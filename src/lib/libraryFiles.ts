import {
  type Book,
  type Character,
  type Place,
  type StoryNode,
  type World,
  type WorldRule,
} from '@/lib/db'
import { withEnteredStates } from '@/lib/library'

import { createMemoryDirectory, type LibraryDirectory } from './libraryDirectory'

export const LIBRARY_FORMAT = 'instanceforge-library'
export const LIBRARY_VERSION = 1

export interface LibraryContents {
  books: Book[]
  worlds: World[]
  places: Place[]
  characters: Character[]
  storyNodes: StoryNode[]
}

interface ForgeFile {
  format: string
  version: number
  updatedAt: number
}

function jsonText(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`
}

function fileId(id: string): string {
  return encodeURIComponent(id)
}

export function bookFilePath(bookId: string): string {
  return `books/${fileId(bookId)}/book.json`
}

export function worldFilePath(bookId: string, worldId: string): string {
  return `books/${fileId(bookId)}/worlds/${fileId(worldId)}/world.json`
}

export function worldImagePath(bookId: string, worldId: string): string {
  return `books/${fileId(bookId)}/worlds/${fileId(worldId)}/media/${fileId(worldId)}.webp`
}

export function characterFilePath(bookId: string, characterId: string): string {
  return `books/${fileId(bookId)}/characters/${fileId(characterId)}.json`
}

export function characterImagePath(bookId: string, characterId: string): string {
  return `books/${fileId(bookId)}/characters/media/${fileId(characterId)}.webp`
}

export function placeFilePath(bookId: string, worldId: string, placeId: string): string {
  return `books/${fileId(bookId)}/worlds/${fileId(worldId)}/places/${fileId(placeId)}.json`
}

export function placeImagePath(bookId: string, worldId: string, placeId: string): string {
  return `books/${fileId(bookId)}/worlds/${fileId(worldId)}/places/media/${fileId(placeId)}.webp`
}

export function storyFilePath(bookId: string, worldId: string, nodeId: string): string {
  return `books/${fileId(bookId)}/worlds/${fileId(worldId)}/story/${fileId(nodeId)}.json`
}

function parseJson(path: string, text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new Error(`无法读取 ${path}`)
  }
}

function asRecord(path: string, value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path} 不是对象`)
  return value as Record<string, unknown>
}

function textField(record: Record<string, unknown>, key: string, fallback = ''): string {
  const value = record[key]
  return typeof value === 'string' ? value : fallback
}

function numberField(record: Record<string, unknown>, key: string, fallback = 0): number {
  const value = record[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function rulesOf(value: unknown): WorldRule[] {
  if (!Array.isArray(value)) return []
  const rules: WorldRule[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const text = textField(record, 'text')
    const id = textField(record, 'id')
    if (!text && !id) continue
    const status = record.status
    rules.push({
      id: id || text,
      text,
      status: status === 'triggered' || status === 'solved' ? status : 'open',
    })
  }
  return rules
}

function worldStatesOf(value: unknown): Character['worldStates'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const states: NonNullable<Character['worldStates']> = {}
  for (const [id, raw] of Object.entries(value)) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue
    const record = raw as Record<string, unknown>
    states[id] = {
      panel: panelOf(record.panel),
      items: stringList(record.items),
      skills: stringList(record.skills),
    }
  }
  return states
}

function statsOf(value: unknown): Record<string, string | number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const stats: Record<string, string | number> = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string' || typeof item === 'number') stats[key] = item
  }
  return stats
}

function panelOf(value: unknown): Record<string, string | number | boolean> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const panel: Record<string, string | number | boolean> = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') panel[key] = item
  }
  return panel
}

function assertFileVersion(path: string, record: Record<string, unknown>): void {
  const version = record.version
  if (version !== undefined && version !== LIBRARY_VERSION) {
    throw new Error(`${path} 的版本是 ${String(version)}，当前应用只读取版本 ${LIBRARY_VERSION}`)
  }
}

async function readOptionalBytes(directory: LibraryDirectory, path: string | null): Promise<Blob | undefined> {
  if (!path) return undefined
  const bytes = await directory.readBytes(path)
  if (!bytes) return undefined
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy.buffer], { type: 'image/webp' })
}

export async function readLibrary(directory: LibraryDirectory): Promise<LibraryContents> {
  const forgeText = await directory.readText('forge.json')
  if (forgeText) {
    const forge = asRecord('forge.json', parseJson('forge.json', forgeText))
    if (forge.format !== LIBRARY_FORMAT) throw new Error('这不是副本工坊的数据目录')
    if (forge.version !== LIBRARY_VERSION) {
      throw new Error(`数据目录版本是 ${String(forge.version)}，当前应用只读取版本 ${LIBRARY_VERSION}`)
    }
  }

  const files = await directory.listFiles()
  const books: Book[] = []
  const worlds: World[] = []
  const places: Place[] = []
  const characters: Character[] = []
  const storyNodes: StoryNode[] = []

  for (const path of files) {
    if (!path.endsWith('.json') || path === 'forge.json') continue
    const text = await directory.readText(path)
    if (!text) continue
    const record = asRecord(path, parseJson(path, text))
    assertFileVersion(path, record)
    const bookMatch = /^books\/([^/]+)\/book\.json$/.exec(path)
    const worldMatch = /^books\/([^/]+)\/worlds\/([^/]+)\/world\.json$/.exec(path)
    const characterMatch = /^books\/([^/]+)\/characters\/([^/]+)\.json$/.exec(path)
    const placeMatch = /^books\/([^/]+)\/worlds\/([^/]+)\/places\/([^/]+)\.json$/.exec(path)
    const storyMatch = /^books\/([^/]+)\/worlds\/([^/]+)\/story\/([^/]+)\.json$/.exec(path)

    if (bookMatch) {
      books.push({
        id: textField(record, 'id') || decodeURIComponent(bookMatch[1] ?? ''),
        name: textField(record, 'name') || '未命名书籍',
        premise: textField(record, 'premise'),
        rules: rulesOf(record.rules),
        updatedAt: numberField(record, 'updatedAt'),
      })
    } else if (worldMatch) {
      const bookId = decodeURIComponent(worldMatch[1] ?? '')
      worlds.push({
        id: textField(record, 'id') || decodeURIComponent(worldMatch[2] ?? ''),
        bookId,
        name: textField(record, 'name') || '未命名小世界',
        summary: textField(record, 'summary'),
        stage: textField(record, 'stage'),
        goal: textField(record, 'goal'),
        rules: rulesOf(record.rules),
        globalStats: statsOf(record.globalStats),
        imagePrompt: textField(record, 'imagePrompt'),
        background: await readOptionalBytes(
          directory,
          textField(record, 'backgroundFile')
            ? `books/${worldMatch[1]}/worlds/${worldMatch[2]}/${textField(record, 'backgroundFile')}`
            : null,
        ),
        updatedAt: numberField(record, 'updatedAt'),
      })
    } else if (characterMatch) {
      const bookId = decodeURIComponent(characterMatch[1] ?? '')
      const id = textField(record, 'id') || decodeURIComponent(characterMatch[2] ?? '')
      const portraitFile = textField(record, 'portraitFile')
      characters.push(
        withEnteredStates({
          id,
          bookId,
          worldId: textField(record, 'worldId'),
          enteredWorldIds: stringList(record.enteredWorldIds),
          name: textField(record, 'name') || '未命名人物',
          bio: textField(record, 'bio'),
          panel: panelOf(record.panel),
          items: stringList(record.items),
          skills: stringList(record.skills),
          worldStates: worldStatesOf(record.worldStates),
          imagePrompt: textField(record, 'imagePrompt'),
          externalIds: stringList(record.externalIds),
          portrait: await readOptionalBytes(
            directory,
            portraitFile ? `books/${characterMatch[1]}/characters/${portraitFile}` : null,
          ),
          updatedAt: numberField(record, 'updatedAt'),
        }),
      )
    } else if (placeMatch) {
      const id = textField(record, 'id') || decodeURIComponent(placeMatch[3] ?? '')
      const imageFile = textField(record, 'imageFile')
      places.push({
        id,
        worldId: textField(record, 'worldId') || decodeURIComponent(placeMatch[2] ?? ''),
        name: textField(record, 'name') || '未命名地点',
        description: textField(record, 'description'),
        clues: stringList(record.clues),
        imagePrompt: textField(record, 'imagePrompt'),
        image: await readOptionalBytes(
          directory,
          imageFile ? `books/${placeMatch[1]}/worlds/${placeMatch[2]}/places/${imageFile}` : null,
        ),
        updatedAt: numberField(record, 'updatedAt'),
      })
    } else if (storyMatch) {
      const content = record.content
      if (typeof content !== 'string') throw new Error(`${path} 缺少正文`)
      storyNodes.push({
        id: textField(record, 'id') || decodeURIComponent(storyMatch[3] ?? ''),
        worldId: textField(record, 'worldId') || decodeURIComponent(storyMatch[2] ?? ''),
        sortOrder: numberField(record, 'sortOrder'),
        chapterTitle: textField(record, 'chapterTitle'),
        stage: textField(record, 'stage'),
        locationId: typeof record.locationId === 'string' ? record.locationId : null,
        presentCharacterIds: stringList(record.presentCharacterIds),
        content,
        changeSummary: stringList(record.changeSummary),
        nextChoices: stringList(record.nextChoices),
        createdAt: numberField(record, 'createdAt'),
      })
    }
  }

  return { books, worlds, places, characters, storyNodes }
}

async function writeForge(directory: LibraryDirectory): Promise<void> {
  const forge: ForgeFile = { format: LIBRARY_FORMAT, version: LIBRARY_VERSION, updatedAt: Date.now() }
  await directory.writeText('forge.json', jsonText(forge))
}

export async function writeBookFile(directory: LibraryDirectory, book: Book): Promise<void> {
  await directory.writeText(
    bookFilePath(book.id),
    jsonText({
      version: LIBRARY_VERSION,
      id: book.id,
      name: book.name,
      premise: book.premise,
      rules: book.rules ?? [],
      updatedAt: book.updatedAt,
    }),
  )
}

export async function writeWorldFile(directory: LibraryDirectory, world: World): Promise<void> {
  const backgroundFile = world.background ? `media/${fileId(world.id)}.webp` : null
  if (world.background) await directory.writeBytes(worldImagePath(world.bookId, world.id), world.background)
  else await directory.remove(worldImagePath(world.bookId, world.id))
  await directory.writeText(
    worldFilePath(world.bookId, world.id),
    jsonText({
      version: LIBRARY_VERSION,
      id: world.id,
      bookId: world.bookId,
      name: world.name,
      summary: world.summary,
      stage: world.stage,
      goal: world.goal,
      rules: world.rules,
      globalStats: world.globalStats,
      imagePrompt: world.imagePrompt ?? '',
      backgroundFile,
      updatedAt: world.updatedAt,
    }),
  )
}

export async function writeCharacterFile(directory: LibraryDirectory, character: Character): Promise<void> {
  const portraitFile = character.portrait ? `media/${fileId(character.id)}.webp` : null
  if (character.portrait) await directory.writeBytes(characterImagePath(character.bookId, character.id), character.portrait)
  else await directory.remove(characterImagePath(character.bookId, character.id))
  await directory.writeText(
    characterFilePath(character.bookId, character.id),
    jsonText({
      version: LIBRARY_VERSION,
      id: character.id,
      bookId: character.bookId,
      worldId: character.worldId,
      enteredWorldIds: character.enteredWorldIds,
      name: character.name,
      bio: character.bio,
      panel: character.panel,
      items: character.items,
      skills: character.skills,
      worldStates: character.worldStates ?? {},
      imagePrompt: character.imagePrompt,
      externalIds: character.externalIds ?? [],
      portraitFile,
      updatedAt: character.updatedAt,
    }),
  )
}

export async function writePlaceFile(directory: LibraryDirectory, bookId: string, place: Place): Promise<void> {
  const imageFile = place.image ? `media/${fileId(place.id)}.webp` : null
  if (place.image) await directory.writeBytes(placeImagePath(bookId, place.worldId, place.id), place.image)
  else await directory.remove(placeImagePath(bookId, place.worldId, place.id))
  await directory.writeText(
    placeFilePath(bookId, place.worldId, place.id),
    jsonText({
      version: LIBRARY_VERSION,
      id: place.id,
      worldId: place.worldId,
      name: place.name,
      description: place.description,
      clues: place.clues,
      imagePrompt: place.imagePrompt,
      imageFile,
      updatedAt: place.updatedAt,
    }),
  )
}

export async function writeStoryFile(directory: LibraryDirectory, bookId: string, node: StoryNode): Promise<void> {
  await directory.writeText(
    storyFilePath(bookId, node.worldId, node.id),
    jsonText({ version: LIBRARY_VERSION, ...node }),
  )
}

/** 用这份内容替换目录里的 books/。目录里其他文件留着。 */
export async function writeLibrary(directory: LibraryDirectory, contents: LibraryContents): Promise<void> {
  await directory.remove('books')
  await writeForge(directory)
  const worldBook = new Map(contents.worlds.map((world) => [world.id, world.bookId]))
  for (const book of contents.books) await writeBookFile(directory, book)
  for (const world of contents.worlds) await writeWorldFile(directory, world)
  for (const character of contents.characters) await writeCharacterFile(directory, character)
  for (const place of contents.places) {
    const bookId = worldBook.get(place.worldId)
    if (!bookId) throw new Error(`地点「${place.name}」找不到所属的小世界`)
    await writePlaceFile(directory, bookId, place)
  }
  for (const node of contents.storyNodes) {
    const bookId = worldBook.get(node.worldId)
    if (!bookId) throw new Error(`剧情「${node.chapterTitle || node.id}」找不到所属的小世界`)
    await writeStoryFile(directory, bookId, node)
  }
}

export async function directoryFromFiles(files: File[]): Promise<LibraryDirectory> {
  const entries = await Promise.all(
    files.map(async (file) => {
      const relative = file.webkitRelativePath || file.name
      return { path: relative.replaceAll('\\', '/'), bytes: new Uint8Array(await file.arrayBuffer()) }
    }),
  )
  const forge = entries.find((entry) => entry.path === 'forge.json' || entry.path.endsWith('/forge.json'))
  const book = entries.find((entry) => /(?:^|\/)books\/[^/]+\/book\.json$/.test(entry.path))
  const marker = forge?.path ?? book?.path
  if (!marker) throw new Error('这个文件夹里没有副本工坊的数据目录')
  const root = marker.slice(0, marker.lastIndexOf('/') + 1)
  const prefix = forge ? root : root.slice(0, root.lastIndexOf('books/'))
  const memory = createMemoryDirectory((files[0]?.webkitRelativePath || '导入的文件夹').split('/')[0] || '导入的文件夹')
  for (const entry of entries) {
    if (!entry.path.startsWith(prefix)) continue
    const path = entry.path.slice(prefix.length)
    if (!path || path.endsWith('/')) continue
    await memory.writeBytes(path, entry.bytes)
  }
  return memory
}
