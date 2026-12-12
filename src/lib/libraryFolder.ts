import Dexie, { type Table, type DBCore, type DBCoreMutateRequest } from 'dexie'

import {
  browserDb,
  folderDb,
  getActiveDb,
  setActiveDb,
  type Book,
  type Character,
  type InstanceForgeDB,
  type Place,
  type StoryNode,
  type World,
} from '@/lib/db'
import { ensureLibrary } from '@/lib/library'
import { useLibrarySource } from '@/stores/librarySource'
import { useWorkspace } from '@/stores/workspace'

import {
  canPickDirectory,
  directoryFromHandle,
  directoryPermission,
  openDirectoryPicker,
  requestDirectoryPermission,
  type LibraryDirectory,
} from './libraryDirectory'
import {
  bookFilePath,
  characterFilePath,
  characterImagePath,
  placeFilePath,
  placeImagePath,
  readLibrary,
  storyFilePath,
  worldFilePath,
  worldImagePath,
  writeBookFile,
  writeCharacterFile,
  writeLibrary,
  writePlaceFile,
  writeStoryFile,
  writeWorldFile,
  directoryFromFiles,
  type LibraryContents,
} from './libraryFiles'

const MIRRORED = new Set(['books', 'worlds', 'places', 'characters', 'storyNodes'])

interface SavedDirectory {
  id: 'library'
  name: string
  autoload: boolean
  handle: FileSystemDirectoryHandle
}

class DirectoryMeta extends Dexie {
  directories!: Table<SavedDirectory, string>

  constructor() {
    super('instanceforge-directory')
    this.version(1).stores({ directories: 'id' })
  }
}

const meta = new DirectoryMeta()

let currentDirectory: LibraryDirectory | null = null
let chosenHandle: FileSystemDirectoryHandle | null = null
let loadDepth = 0
let writeChain: Promise<void> = Promise.resolve()
const worldBook = new Map<string, string>()
const filePath = new Map<string, string>()

function remember(table: string, id: string, path: string): void {
  filePath.set(`${table}:${id}`, path)
}

function remembered(table: string, id: string): string | undefined {
  return filePath.get(`${table}:${id}`)
}

function forgetTable(table: string): void {
  const prefix = `${table}:`
  for (const key of [...filePath.keys()]) {
    if (key.startsWith(prefix)) filePath.delete(key)
  }
}

function indexContents(contents: LibraryContents): void {
  filePath.clear()
  worldBook.clear()
  for (const book of contents.books) remember('books', book.id, bookFilePath(book.id))
  for (const world of contents.worlds) {
    worldBook.set(world.id, world.bookId)
    remember('worlds', world.id, worldFilePath(world.bookId, world.id))
  }
  for (const character of contents.characters) {
    remember('characters', character.id, characterFilePath(character.bookId, character.id))
  }
  for (const place of contents.places) {
    const bookId = worldBook.get(place.worldId)
    if (bookId) remember('places', place.id, placeFilePath(bookId, place.worldId, place.id))
  }
  for (const node of contents.storyNodes) {
    const bookId = worldBook.get(node.worldId)
    if (bookId) remember('storyNodes', node.id, storyFilePath(bookId, node.worldId, node.id))
  }
}

function enqueue(task: () => Promise<void>): Promise<void> {
  const run = writeChain.then(task, task)
  writeChain = run.then(
    () => undefined,
    (error: unknown) => {
      const message = error instanceof Error ? error.message : '写入文件夹失败'
      useWorkspace.getState().setNotice(message)
    },
  )
  return run
}

/** 文件夹模式下，把这本书的目录整棵删掉，避免只删了索引、图片还留在磁盘上。 */
export async function removeBookDirectory(bookId: string): Promise<void> {
  if (!currentDirectory || getActiveDb() !== folderDb) return
  await flushFolderWrites()
  const prefix = `books/${encodeURIComponent(bookId)}`
  await currentDirectory.remove(prefix)
  for (const [key, path] of [...filePath.entries()]) {
    if (path === prefix || path.startsWith(`${prefix}/`)) filePath.delete(key)
  }
}

export function flushFolderWrites(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(() => {
      void enqueue(async () => undefined).then(resolve, resolve)
    }, 30)
  })
}

async function bookIdOfWorld(worldId: string): Promise<string> {
  const known = worldBook.get(worldId)
  if (known) return known
  const world = await folderDb.worlds.get(worldId)
  if (!world?.bookId) throw new Error('找不到小世界所属的书，没有写入文件夹')
  worldBook.set(worldId, world.bookId)
  return world.bookId
}

async function writeRow(table: string, row: Book | World | Place | Character | StoryNode): Promise<void> {
  const directory = currentDirectory
  if (!directory) return
  if (table === 'books') {
    const book = row as Book
    await writeBookFile(directory, book)
    remember(table, book.id, bookFilePath(book.id))
    return
  }
  if (table === 'worlds') {
    const world = row as World
    worldBook.set(world.id, world.bookId)
    await writeWorldFile(directory, world)
    remember(table, world.id, worldFilePath(world.bookId, world.id))
    return
  }
  if (table === 'characters') {
    const character = row as Character
    await writeCharacterFile(directory, character)
    remember(table, character.id, characterFilePath(character.bookId, character.id))
    return
  }
  if (table === 'places') {
    const place = row as Place
    const bookId = await bookIdOfWorld(place.worldId)
    await writePlaceFile(directory, bookId, place)
    remember(table, place.id, placeFilePath(bookId, place.worldId, place.id))
    return
  }
  if (table === 'storyNodes') {
    const node = row as StoryNode
    const bookId = await bookIdOfWorld(node.worldId)
    await writeStoryFile(directory, bookId, node)
    remember(table, node.id, storyFilePath(bookId, node.worldId, node.id))
  }
}

async function removeRow(table: string, id: string): Promise<void> {
  const directory = currentDirectory
  if (!directory) return
  const path = remembered(table, id)
  if (path) await directory.remove(path)
  if (table === 'characters') {
    const bookId = path?.split('/')[1]
    if (bookId) await directory.remove(characterImagePath(decodeURIComponent(bookId), id))
  }
  if (table === 'places' && path) {
    const parts = path.split('/')
    const bookKey = parts[1]
    const worldKey = parts[3]
    if (bookKey && worldKey) {
      await directory.remove(placeImagePath(decodeURIComponent(bookKey), decodeURIComponent(worldKey), id))
    }
  }
  if (table === 'worlds') {
    const parts = path?.split('/') ?? []
    const bookKey = parts[1]
    const worldKey = parts[3]
    if (bookKey && worldKey) {
      await directory.remove(worldImagePath(decodeURIComponent(bookKey), decodeURIComponent(worldKey)))
    }
    worldBook.delete(id)
  }
  filePath.delete(`${table}:${id}`)
}

function keysOf(request: DBCoreMutateRequest): string[] {
  if (request.type === 'delete') return request.keys.map(String)
  if (request.type === 'add') return (request.values ?? []).map((value: { id?: string }) => String(value.id ?? ''))
  if (request.type === 'put') {
    if (request.values?.length) return request.values.map((value: { id?: string }) => String(value.id ?? ''))
    if (request.updates) return request.updates.keys.map(String)
    if (request.keys?.length) return request.keys.map(String)
  }
  return []
}

function installMirror(database: InstanceForgeDB): void {
  database.use({
    stack: 'dbcore',
    name: 'library-directory',
    create(downlevel: DBCore) {
      return {
        ...downlevel,
        table(tableName: string) {
          const table = downlevel.table(tableName)
          return {
            ...table,
            mutate(request: DBCoreMutateRequest) {
              const skip = loadDepth > 0 || !currentDirectory || !MIRRORED.has(tableName)
              const result = table.mutate(request)
              if (!skip) {
                const kind = request.type === 'deleteRange' ? 'clear' : request.type === 'delete' ? 'delete' : 'write'
                const keys = keysOf(request)
                void result.then(() => {
                  setTimeout(() => {
                    void enqueue(() => persistTable(tableName, kind, keys))
                  }, 0)
                })
              }
              return result
            },
          }
        },
      }
    },
  })
}

async function persistTable(tableName: string, kind: 'clear' | 'delete' | 'write', keys: string[]): Promise<void> {
  if (!currentDirectory || getActiveDb() !== folderDb) return
  if (kind === 'clear') {
    for (const [key, path] of [...filePath.entries()]) {
      if (!key.startsWith(`${tableName}:`)) continue
      await currentDirectory.remove(path)
    }
    forgetTable(tableName)
    return
  }
  if (kind === 'delete') {
    for (const key of keys) await removeRow(tableName, key)
    return
  }
  for (const key of keys) {
    if (!key) continue
    const row = (await folderDb.table(tableName).get(key)) as Book | World | Place | Character | StoryNode | undefined
    if (row) await writeRow(tableName, row)
    else await removeRow(tableName, key)
  }
}

installMirror(folderDb)

async function collect(source: InstanceForgeDB): Promise<LibraryContents> {
  const [books, worlds, places, characters, storyNodes] = await Promise.all([
    source.books.toArray(),
    source.worlds.toArray(),
    source.places.toArray(),
    source.characters.toArray(),
    source.storyNodes.toArray(),
  ])
  return { books, worlds, places, characters, storyNodes }
}

async function fillFolder(contents: LibraryContents): Promise<void> {
  loadDepth += 1
  try {
    await folderDb.transaction(
      'rw',
      folderDb.books,
      folderDb.worlds,
      folderDb.places,
      folderDb.characters,
      folderDb.storyNodes,
      async () => {
        await folderDb.books.clear()
        await folderDb.worlds.clear()
        await folderDb.places.clear()
        await folderDb.characters.clear()
        await folderDb.storyNodes.clear()
        await folderDb.books.bulkPut(contents.books)
        await folderDb.worlds.bulkPut(contents.worlds)
        await folderDb.places.bulkPut(contents.places)
        await folderDb.characters.bulkPut(contents.characters)
        await folderDb.storyNodes.bulkPut(contents.storyNodes)
      },
    )
    await folderDb.snapshots.clear()
  } finally {
    await new Promise((resolve) => setTimeout(resolve, 0))
    loadDepth -= 1
  }
  indexContents(contents)
}

async function saveHandle(handle: FileSystemDirectoryHandle, autoload: boolean): Promise<void> {
  chosenHandle = handle
  try {
    await meta.directories.put({ id: 'library', name: handle.name, autoload, handle })
  } catch {
    useWorkspace.getState().setNotice('这个浏览器记不住文件夹，下次打开要重新选择')
  }
  useLibrarySource.getState().patch({ folderName: handle.name, needsPermission: false, error: null })
}

export async function chooseLibraryDirectory(): Promise<void> {
  if (!canPickDirectory()) {
    throw new Error('这个浏览器不能选择并持续写入文件夹')
  }
  const handle = await openDirectoryPicker()
  currentDirectory = directoryFromHandle(handle)
  await saveHandle(handle, false)
}

export async function loadChosenDirectory(): Promise<void> {
  if (!currentDirectory || !chosenHandle) throw new Error('先选择一个文件夹')
  const permission = await requestDirectoryPermission(chosenHandle)
  if (permission !== 'granted') throw new Error('没有获得文件夹的读写权限')
  const contents = await readLibrary(currentDirectory)
  await fillFolder(contents)
  setActiveDb(folderDb, true)
  useWorkspace.getState().showBooks()
  await saveHandle(chosenHandle, true)
  useLibrarySource.getState().patch({ mode: 'folder', folderName: currentDirectory.label, needsPermission: false })
  useWorkspace.getState().setNotice(`已从「${currentDirectory.label}」加载`)
}

export async function writeBrowserLibraryToChosen(): Promise<void> {
  if (!currentDirectory || !chosenHandle) throw new Error('先选择一个文件夹')
  const permission = await requestDirectoryPermission(chosenHandle)
  if (permission !== 'granted') throw new Error('没有获得文件夹的读写权限')
  await ensureLibrary(browserDb)
  await writeLibrary(currentDirectory, await collect(browserDb))
  await saveHandle(chosenHandle, true)
  if (getActiveDb() === folderDb) {
    const contents = await readLibrary(currentDirectory)
    await fillFolder(contents)
    setActiveDb(folderDb, true)
    useWorkspace.getState().showBooks()
  }
  useWorkspace.getState().setNotice(`已把浏览器库写入「${currentDirectory.label}」`)
}

export function switchToBrowserLibrary(): void {
  setActiveDb(browserDb, true)
  useWorkspace.getState().showBooks()
  useLibrarySource.getState().patch({ mode: 'browser', needsPermission: false })
  useWorkspace.getState().setNotice('已改用浏览器库')
}

export async function reauthorizeLibraryDirectory(): Promise<void> {
  const saved = await meta.directories.get('library')
  if (!saved) throw new Error('还没有记住的文件夹')
  const permission = await requestDirectoryPermission(saved.handle)
  if (permission !== 'granted') throw new Error('没有获得文件夹的读写权限')
  chosenHandle = saved.handle
  currentDirectory = directoryFromHandle(saved.handle)
  await loadChosenDirectory()
}

export async function importDirectoryFiles(files: File[]): Promise<void> {
  const directory = await directoryFromFiles(files)
  const contents = await readLibrary(directory)
  await browserDb.transaction(
    'rw',
    browserDb.books,
    browserDb.worlds,
    browserDb.places,
    browserDb.characters,
    browserDb.storyNodes,
    async () => {
      for (const book of contents.books) await browserDb.books.put(book)
      for (const world of contents.worlds) await browserDb.worlds.put(world)
      for (const place of contents.places) await browserDb.places.put(place)
      for (const character of contents.characters) await browserDb.characters.put(character)
      for (const node of contents.storyNodes) await browserDb.storyNodes.put(node)
    },
  )
  await ensureLibrary()
  if (getActiveDb() !== browserDb) switchToBrowserLibrary()
  else setActiveDb(browserDb, true)
  useWorkspace.getState().showBooks()
  useWorkspace.getState().setNotice('已导入到浏览器库。之后的修改不会写回手机上的文件夹。')
}

export async function restoreLibraryDirectory(): Promise<void> {
  try {
    const saved = await meta.directories.get('library')
    if (!saved?.autoload) return
    const permission = await directoryPermission(saved.handle)
    useLibrarySource.getState().patch({ folderName: saved.name })
    if (permission !== 'granted') {
      chosenHandle = saved.handle
      currentDirectory = directoryFromHandle(saved.handle)
      useLibrarySource.getState().patch({ needsPermission: true, mode: 'browser' })
      return
    }
    chosenHandle = saved.handle
    currentDirectory = directoryFromHandle(saved.handle)
    const contents = await readLibrary(currentDirectory)
    await fillFolder(contents)
    setActiveDb(folderDb, true)
    useLibrarySource.getState().patch({ mode: 'folder', folderName: saved.name, needsPermission: false })
  } catch (error) {
    useLibrarySource.getState().patch({
      mode: 'browser',
      needsPermission: false,
      error: error instanceof Error ? error.message : '没有打开上次的文件夹',
    })
  }
}

/** 测试和脚本用来把一份内存目录接到当前会话。 */
export async function attachLibraryDirectory(directory: LibraryDirectory): Promise<void> {
  currentDirectory = directory
  chosenHandle = null
  const contents = await readLibrary(directory)
  await fillFolder(contents)
  setActiveDb(folderDb, true)
  useLibrarySource.getState().patch({ mode: 'folder', folderName: directory.label, needsPermission: false })
}
