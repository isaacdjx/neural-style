import 'fake-indexeddb/auto'

import { browserDb, db } from '../src/lib/db'
import { createMemoryDirectory } from '../src/lib/libraryDirectory'
import { bookFilePath, readLibrary, writeLibrary } from '../src/lib/libraryFiles'
import { attachLibraryDirectory, flushFolderWrites, switchToBrowserLibrary } from '../src/lib/libraryFolder'

async function main() {
  const directory = createMemoryDirectory('测试目录')
  const portrait = new Blob([Uint8Array.from([1, 2, 3, 4])], { type: 'image/webp' })
  await writeLibrary(directory, {
    books: [{ id: 'book_demo', name: '示例书', premise: '最初的元设定', updatedAt: 1 }],
    worlds: [
      {
        id: 'world_demo',
        bookId: 'book_demo',
        name: '示例小世界',
        summary: '简介',
        stage: '第一日',
        goal: '找到出口',
        rules: [{ id: 'rule_demo', text: '一条规则', status: 'open' }],
        globalStats: { 人数: 1 },
        updatedAt: 1,
      },
    ],
    places: [],
    characters: [
      {
        id: 'char_demo',
        bookId: 'book_demo',
        worldId: 'world_demo',
        enteredWorldIds: ['world_demo'],
        name: '示例人物',
        bio: '',
        panel: {},
        items: [],
        skills: [],
        imagePrompt: '',
        portrait,
        updatedAt: 1,
      },
    ],
    storyNodes: [
      {
        id: 'node_demo',
        worldId: 'world_demo',
        sortOrder: 1,
        chapterTitle: '开场',
        stage: '',
        locationId: null,
        presentCharacterIds: [],
        content: '正文还在。',
        changeSummary: [],
        nextChoices: [],
        createdAt: 1,
      },
    ],
  })

  const forge = await directory.readText('forge.json')
  if (!forge?.includes('"version": 1') || !forge.includes('instanceforge-library')) {
    throw new Error(`forge.json was ${forge}`)
  }
  const loaded = await readLibrary(directory)
  if (loaded.books[0]?.name !== '示例书' || loaded.storyNodes[0]?.content !== '正文还在。') {
    throw new Error('readLibrary dropped text')
  }
  const bytes = new Uint8Array(await (loaded.characters[0]?.portrait?.arrayBuffer() ?? Promise.resolve(new ArrayBuffer(0))))
  if (bytes.length !== 4 || bytes[0] !== 1) throw new Error('portrait bytes were not stored as a file')

  await browserDb.books.put({ id: 'book_browser', name: '浏览器里的书', premise: '只在浏览器', updatedAt: 2 })
  await attachLibraryDirectory(directory)
  if ((await db.books.get('book_demo'))?.premise !== '最初的元设定') throw new Error('folder was not loaded')
  if (await db.books.get('book_browser')) throw new Error('browser book leaked into the folder view')

  await db.books.put({ id: 'book_demo', name: '示例书', premise: '改过的元设定', updatedAt: 3 })
  await db.worlds.update('world_demo', { goal: '改过的目标' })
  await flushFolderWrites()

  const bookText = await directory.readText(bookFilePath('book_demo'))
  if (!bookText?.includes('改过的元设定')) throw new Error(`book file was not updated: ${bookText}`)
  const worldText = await directory.readText('books/book_demo/worlds/world_demo/world.json')
  if (!worldText?.includes('改过的目标')) throw new Error(`world file was not updated: ${worldText}`)
  if ((await browserDb.books.get('book_demo'))?.premise === '改过的元设定') {
    throw new Error('folder edit was written into the browser library')
  }
  if ((await browserDb.books.get('book_browser'))?.premise !== '只在浏览器') {
    throw new Error('browser library was lost')
  }

  switchToBrowserLibrary()
  if ((await db.books.get('book_browser'))?.name !== '浏览器里的书') throw new Error('switching back did not restore the browser library')
  if ((await db.books.get('book_demo'))?.premise === '改过的元设定') throw new Error('browser view is showing the folder edit')

  console.log('library-directory-ok')
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
