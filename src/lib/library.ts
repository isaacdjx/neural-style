import {
  db,
  MIGRATED_BOOK_NAME,
  type Book,
  type Character,
  type CharacterWorldState,
  type InstanceForgeDB,
} from '@/lib/db'
import { createId } from '@/lib/ids'

function copyState(
  panel: Record<string, string | number | boolean> | undefined,
  items: string[] | undefined,
  skills: string[] | undefined,
): CharacterWorldState {
  return {
    panel: { ...(panel ?? {}) },
    items: [...(items ?? [])],
    skills: [...(skills ?? [])],
  }
}

export function enteredWorldIdsOf(character: Character): string[] {
  if (Array.isArray(character.enteredWorldIds)) return character.enteredWorldIds.filter(Boolean)
  return character.worldId ? [character.worldId] : []
}

/** 当前小世界里的状态。还没单独存过时，用人物上的初始面板、物品和技能。 */
export function stateForWorld(character: Character, worldId: string): CharacterWorldState {
  const stored = character.worldStates?.[worldId]
  if (stored) return copyState(stored.panel, stored.items, stored.skills)
  return copyState(character.panel, character.items, character.skills)
}

/** 给已经进入的每个小世界补上一份自己的状态，不改初始面板，也不把已有状态清空。 */
export function withEnteredStates(character: Character): Character {
  const ids = enteredWorldIdsOf(character)
  if (ids.length === 0) return character
  const worldStates = { ...(character.worldStates ?? {}) }
  let changed = false
  for (const id of ids) {
    if (worldStates[id]) continue
    worldStates[id] = copyState(character.panel, character.items, character.skills)
    changed = true
  }
  if (!changed) return character
  return { ...character, worldStates }
}

/** 还没有 bookId 的旧副本、以及缺字段的人物，收进同一本书。 */
export async function ensureLibrary(source?: InstanceForgeDB): Promise<void> {
  const database = source ?? db
  const [books, worlds, characters] = await Promise.all([
    database.books.toArray(),
    database.worlds.toArray(),
    database.characters.toArray(),
  ])
  const orphanWorlds = worlds.filter((world) => !world.bookId)
  const orphanCharacters = characters.filter(
    (character) => !character.bookId || !Array.isArray(character.enteredWorldIds),
  )
  if (orphanWorlds.length > 0 || orphanCharacters.length > 0) {
    const earliest = books.slice().sort((a, b) => a.updatedAt - b.updatedAt)[0]
    let bookId = earliest?.id
    if (!bookId) {
      bookId = createId('book')
      const book: Book = {
        id: bookId,
        name: MIGRATED_BOOK_NAME,
        premise: '',
        updatedAt: Date.now(),
      }
      await database.books.add(book)
    }

    await database.transaction('rw', database.worlds, database.characters, async () => {
      for (const world of orphanWorlds) {
        await database.worlds.update(world.id, { bookId })
      }
      for (const character of characters) {
        const patch: Partial<Character> = {}
        if (!character.bookId) patch.bookId = bookId
        if (!Array.isArray(character.enteredWorldIds)) {
          patch.enteredWorldIds = character.worldId ? [character.worldId] : []
        }
        if (Object.keys(patch).length > 0) await database.characters.update(character.id, patch)
      }
    })
  }

  const currentCharacters = await database.characters.toArray()
  const withStates = currentCharacters.filter((character, index) => withEnteredStates(character) !== currentCharacters[index])
  if (withStates.length === 0) return
  await database.transaction('rw', database.characters, async () => {
    for (const character of withStates) await database.characters.put(withEnteredStates(character))
  })
}

/**
 * 协议新建副本时要挂到一本书上。
 * 优先用当前世界所在的书，否则用最早的一本书，再没有就建「默认书籍」。
 * 调用方的事务必须包含 books 表。
 */
export async function ensureBookId(preferredWorldId: string | null, existingBookId?: string): Promise<string> {
  if (existingBookId) return existingBookId
  if (preferredWorldId) {
    const current = await db.worlds.get(preferredWorldId)
    if (current?.bookId) return current.bookId
  }
  const books = await db.books.orderBy('updatedAt').toArray()
  const earliest = books[0]
  if (earliest) return earliest.id
  const book: Book = {
    id: createId('book'),
    name: MIGRATED_BOOK_NAME,
    premise: '',
    updatedAt: Date.now(),
  }
  await db.books.add(book)
  return book.id
}

export function isInWorld(character: Character, worldId: string): boolean {
  if (Array.isArray(character.enteredWorldIds)) return character.enteredWorldIds.includes(worldId)
  return character.worldId === worldId
}

/** 已经进入这个小世界的人物。旧数据只写了 worldId 时也算进去。 */
export async function charactersInWorld(worldId: string): Promise<Character[]> {
  const [entered, legacy] = await Promise.all([
    db.characters.where('enteredWorldIds').equals(worldId).toArray(),
    db.characters.where('worldId').equals(worldId).toArray(),
  ])
  const map = new Map<string, Character>()
  for (const character of entered) map.set(character.id, character)
  for (const character of legacy) {
    if (!Array.isArray(character.enteredWorldIds)) map.set(character.id, character)
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh'))
}

export async function enterCharacters(characterIds: string[], worldId: string): Promise<void> {
  const unique = [...new Set(characterIds)]
  await db.transaction('rw', db.characters, async () => {
    for (const id of unique) {
      const character = await db.characters.get(id)
      if (!character) continue
      const entered = new Set(
        Array.isArray(character.enteredWorldIds)
          ? character.enteredWorldIds
          : character.worldId
            ? [character.worldId]
            : [],
      )
      entered.add(worldId)
      const drafted = withEnteredStates({ ...character, enteredWorldIds: [...entered] })
      await db.characters.update(id, {
        enteredWorldIds: drafted.enteredWorldIds,
        worldStates: drafted.worldStates,
        worldId: character.worldId || worldId,
        updatedAt: Date.now(),
      })
    }
  })
}

export async function removeCharacterFromWorld(characterId: string, worldId: string): Promise<void> {
  const character = await db.characters.get(characterId)
  if (!character) return
  const entered = (Array.isArray(character.enteredWorldIds) ? character.enteredWorldIds : []).filter(
    (id) => id !== worldId,
  )
  await db.characters.update(characterId, {
    enteredWorldIds: entered,
    worldId: character.worldId === worldId ? (entered[0] ?? '') : character.worldId,
    updatedAt: Date.now(),
  })
}
