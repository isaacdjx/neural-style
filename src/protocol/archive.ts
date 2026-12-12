import JSZip from 'jszip'

import { db, type Book, type Character, type Place, type StoryNode, type World } from '@/lib/db'
import { ensureLibrary } from '@/lib/library'

const DATA_FILE = 'instanceforge.json'

interface ArchivePlace extends Omit<Place, 'image'> {
  imageFile?: string
}

interface ArchiveCharacter extends Omit<Character, 'portrait' | 'bookId' | 'enteredWorldIds'> {
  bookId?: string
  enteredWorldIds?: string[]
  portraitFile?: string
}

interface ArchiveWorld extends Omit<World, 'bookId' | 'background' | 'imagePrompt'> {
  bookId?: string
  imagePrompt?: string
  backgroundFile?: string
}

interface ArchiveFile {
  version: 1 | 2
  books?: Book[]
  worlds: ArchiveWorld[]
  places: ArchivePlace[]
  characters: ArchiveCharacter[]
  storyNodes: StoryNode[]
}

export interface ArchivePlan {
  summary: string[]
  data: ArchiveFile
  images: Map<string, Blob>
}

function isArchiveFile(value: unknown): value is ArchiveFile {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<ArchiveFile>
  return (
    (record.version === 1 || record.version === 2) &&
    (record.books === undefined || Array.isArray(record.books)) &&
    Array.isArray(record.worlds) &&
    Array.isArray(record.places) &&
    Array.isArray(record.characters) &&
    Array.isArray(record.storyNodes)
  )
}

export async function exportArchive(): Promise<Blob> {
  const zip = new JSZip()
  const [books, worlds, places, characters, storyNodes] = await Promise.all([
    db.books.toArray(),
    db.worlds.toArray(),
    db.places.toArray(),
    db.characters.toArray(),
    db.storyNodes.toArray(),
  ])
  const data: ArchiveFile = {
    version: 2,
    books,
    worlds: worlds.map((world) => {
      const { background, ...rest } = world
      if (!background) return rest
      const backgroundFile = `images/world-${world.id}.webp`
      zip.file(backgroundFile, background)
      return { ...rest, backgroundFile }
    }),
    places: places.map((place) => {
      const { image, ...rest } = place
      if (!image) return rest
      const imageFile = `images/place-${place.id}.webp`
      zip.file(imageFile, image)
      return { ...rest, imageFile }
    }),
    characters: characters.map((character) => {
      const { portrait, ...rest } = character
      if (!portrait) return rest
      const portraitFile = `images/character-${character.id}.webp`
      zip.file(portraitFile, portrait)
      return { ...rest, portraitFile }
    }),
    storyNodes,
  }
  zip.file(DATA_FILE, JSON.stringify(data))
  return zip.generateAsync({ type: 'blob' })
}

export async function readArchive(file: Blob): Promise<ArchivePlan> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    throw new Error('这不是有效的 zip 文件')
  }
  const entry = zip.file(DATA_FILE)
  if (!entry) throw new Error('压缩包里没有 instanceforge.json')

  let parsed: unknown
  try {
    parsed = JSON.parse(await entry.async('string'))
  } catch {
    throw new Error('instanceforge.json 无法解析')
  }
  if (!isArchiveFile(parsed)) throw new Error('压缩包格式无法识别')

  const needed = [
    ...parsed.worlds.map((world) => world.backgroundFile),
    ...parsed.places.map((place) => place.imageFile),
    ...parsed.characters.map((character) => character.portraitFile),
  ].filter((name): name is string => Boolean(name))
  const images = new Map<string, Blob>()
  for (const name of needed) {
    const image = zip.file(name)
    if (!image) throw new Error(`缺少图片文件 ${name}`)
    images.set(name, await image.async('blob'))
  }

  const [existingWorlds, existingBooks] = await Promise.all([db.worlds.toArray(), db.books.toArray()])
  const existing = new Set(existingWorlds.map((world) => world.id))
  const knownBooks = new Set(existingBooks.map((book) => book.id))
  const bookLines = (parsed.books ?? []).map(
    (book) => `${knownBooks.has(book.id) ? '覆盖' : '新增'}书籍：${book.name}`,
  )
  const worldLines =
    parsed.worlds.length === 0
      ? ['压缩包里没有副本']
      : parsed.worlds.map((world) => `${existing.has(world.id) ? '覆盖' : '新增'}副本：${world.name}`)
  return { summary: [...bookLines, ...worldLines], data: parsed, images }
}

export async function applyArchive(plan: ArchivePlan): Promise<void> {
  const worldIds = new Set(plan.data.worlds.map((world) => world.id))
  await db.transaction('rw', db.books, db.worlds, db.places, db.characters, db.storyNodes, async () => {
    for (const book of plan.data.books ?? []) await db.books.put({ ...book, rules: book.rules ?? [] })
    for (const worldId of worldIds) {
      const nextPlaces = new Set(plan.data.places.filter((place) => place.worldId === worldId).map((place) => place.id))
      const nextCharacters = new Set(
        plan.data.characters.filter((character) => character.worldId === worldId).map((character) => character.id),
      )
      const nextNodes = new Set(
        plan.data.storyNodes.filter((node) => node.worldId === worldId).map((node) => node.id),
      )
      for (const place of await db.places.where('worldId').equals(worldId).toArray()) {
        if (!nextPlaces.has(place.id)) await db.places.delete(place.id)
      }
      for (const character of await db.characters.where('worldId').equals(worldId).toArray()) {
        if (!nextCharacters.has(character.id)) await db.characters.delete(character.id)
      }
      for (const node of await db.storyNodes.where('worldId').equals(worldId).toArray()) {
        if (!nextNodes.has(node.id)) await db.storyNodes.delete(node.id)
      }
    }

    for (const world of plan.data.worlds) {
      const { backgroundFile, ...rest } = world
      await db.worlds.put({
        ...rest,
        bookId: rest.bookId ?? '',
        imagePrompt: rest.imagePrompt ?? '',
        background: backgroundFile ? plan.images.get(backgroundFile) : undefined,
      })
    }
    for (const place of plan.data.places) {
      const { imageFile, ...rest } = place
      await db.places.put({ ...rest, image: imageFile ? plan.images.get(imageFile) : undefined })
    }
    for (const character of plan.data.characters) {
      const { portraitFile, ...rest } = character
      await db.characters.put({
        ...rest,
        bookId: rest.bookId ?? '',
        enteredWorldIds: rest.enteredWorldIds ?? (rest.worldId ? [rest.worldId] : []),
        portrait: portraitFile ? plan.images.get(portraitFile) : undefined,
      })
    }
    for (const node of plan.data.storyNodes) await db.storyNodes.put(node)
  })
  await ensureLibrary()
}
