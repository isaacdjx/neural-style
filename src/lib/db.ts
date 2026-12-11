import Dexie, { type Table } from 'dexie'

/** 规则状态：未触发 / 已触发 / 已破解。 */
export type RuleStatus = 'open' | 'triggered' | 'solved'

export interface WorldRule {
  id: string
  text: string
  status: RuleStatus
}

/** 旧副本归入的那本书。用户可以改名。 */
export const MIGRATED_BOOK_NAME = '默认书籍'

/**
 * 书籍：用户设定的大世界元设定。
 * 小世界挂在某一本书下面。
 */
export interface Book {
  id: string
  name: string
  /** 大世界元设定 */
  premise: string
  updatedAt: number
}

/** 小世界。名称、简介、阶段、目标和规则是它的元设定。 */
export interface World {
  id: string
  bookId: string
  name: string
  summary: string
  stage: string
  goal: string
  rules: WorldRule[]
  globalStats: Record<string, string | number>
  updatedAt: number
}

export interface Place {
  id: string
  worldId: string
  name: string
  description: string
  clues: string[]
  imagePrompt: string
  image?: Blob
  updatedAt: number
}

export interface Character {
  id: string
  bookId: string
  /**
   * 最初写入的小世界。还没进入任何世界时为空字符串。
   * 协议和旧项目包仍用这个字段认出人物属于哪个副本。
   */
  worldId: string
  /** 已经进入的小世界。同一人物可以进入这本书下的多个世界。 */
  enteredWorldIds: string[]
  name: string
  bio: string
  panel: Record<string, string | number | boolean>
  items: string[]
  skills: string[]
  imagePrompt: string
  portrait?: Blob
  updatedAt: number
}

export interface StoryNode {
  id: string
  worldId: string
  sortOrder: number
  chapterTitle: string
  stage: string
  locationId: string | null
  presentCharacterIds: string[]
  content: string
  changeSummary: string[]
  nextChoices: string[]
  createdAt: number
}

/** 导入前快照。用来一键回滚。 */
export interface Snapshot {
  id: string
  worldId: string
  label: string
  createdAt: number
  payload: unknown
}

/**
 * 本地库。图片以 Blob 存放，避免 localStorage 的体积上限。
 * 版本 2 增加书籍，并把已有副本收进一本书。
 */
export class InstanceForgeDB extends Dexie {
  books!: Table<Book, string>
  worlds!: Table<World, string>
  places!: Table<Place, string>
  characters!: Table<Character, string>
  storyNodes!: Table<StoryNode, string>
  snapshots!: Table<Snapshot, string>

  constructor() {
    super('instanceforge')
    this.version(1).stores({
      worlds: 'id, updatedAt',
      places: 'id, worldId, updatedAt',
      characters: 'id, worldId, name, updatedAt',
      storyNodes: 'id, worldId, sortOrder, createdAt',
      snapshots: 'id, worldId, createdAt',
    })
    this.version(2)
      .stores({
        books: 'id, updatedAt',
        worlds: 'id, bookId, updatedAt',
        places: 'id, worldId, updatedAt',
        characters: 'id, bookId, worldId, *enteredWorldIds, name, updatedAt',
        storyNodes: 'id, worldId, sortOrder, createdAt',
        snapshots: 'id, worldId, createdAt',
      })
      .upgrade(async (tx) => {
        const worlds = (await tx.table('worlds').toArray()) as World[]
        const characters = (await tx.table('characters').toArray()) as Character[]
        const orphanWorld = worlds.some((world) => !world.bookId)
        const orphanCharacter = characters.some(
          (character) => !character.bookId || !Array.isArray(character.enteredWorldIds),
        )
        if (!orphanWorld && !orphanCharacter) return

        const bookId = `book_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`
        await tx.table('books').add({
          id: bookId,
          name: MIGRATED_BOOK_NAME,
          premise: '',
          updatedAt: Date.now(),
        })
        for (const world of worlds) {
          if (!world.bookId) await tx.table('worlds').update(world.id, { bookId })
        }
        for (const character of characters) {
          const patch: Partial<Character> = {}
          if (!character.bookId) patch.bookId = bookId
          if (!Array.isArray(character.enteredWorldIds)) {
            patch.enteredWorldIds = character.worldId ? [character.worldId] : []
          }
          if (Object.keys(patch).length > 0) await tx.table('characters').update(character.id, patch)
        }
      })
  }
}

export const db = new InstanceForgeDB()
