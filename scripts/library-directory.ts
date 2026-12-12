import 'fake-indexeddb/auto'

import { browserDb, db } from '../src/lib/db'
import { createMemoryDirectory } from '../src/lib/libraryDirectory'
import { deleteAllBooks, deleteBook, ensureLibrary, stateForWorld } from '../src/lib/library'
import { bookFilePath, readLibrary, worldImagePath, writeBookFile, writeCharacterFile, writeLibrary, writeWorldFile } from '../src/lib/libraryFiles'
import { formatWorldState } from '../src/protocol/context'
import { applyArchive, exportArchive, readArchive } from '../src/protocol/archive'
import { applyProtocol } from '../src/protocol/merge'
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
        imagePrompt: '',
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

  const longPremise = '改过的元设定\n\n第二章\n灯塔每三声换一次颜色。'
  await db.books.put({ id: 'book_demo', name: '示例书', premise: longPremise, updatedAt: 3 })
  await db.worlds.update('world_demo', { goal: '改过的目标' })
  await flushFolderWrites()

  const bookText = await directory.readText(bookFilePath('book_demo'))
  if (!bookText?.includes('改过的元设定') || !bookText.includes('灯塔每三声换一次颜色。')) {
    throw new Error(`book file was not updated: ${bookText}`)
  }
  const rereadBook = (await readLibrary(directory)).books.find((book) => book.id === 'book_demo')
  if (rereadBook?.premise !== longPremise) throw new Error('long book premise lost its line breaks')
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

  const oldDirectory = createMemoryDirectory('旧目录')
  await oldDirectory.writeText(
    'forge.json',
    JSON.stringify({ format: 'instanceforge-library', version: 1, updatedAt: 1 }),
  )
  await oldDirectory.writeText(
    'books/book_old/book.json',
    JSON.stringify({ version: 1, id: 'book_old', name: '旧书', premise: '', updatedAt: 1 }),
  )
  await oldDirectory.writeText(
    'books/book_old/worlds/world_old/world.json',
    JSON.stringify({
      version: 1,
      id: 'world_old',
      bookId: 'book_old',
      name: '旧世界',
      summary: '',
      stage: '',
      goal: '',
      rules: [],
      globalStats: {},
      updatedAt: 1,
    }),
  )
  const oldLibrary = await readLibrary(oldDirectory)
  const oldWorld = oldLibrary.worlds.find((world) => world.id === 'world_old')
  if (!oldWorld || oldWorld.imagePrompt !== '' || oldWorld.background) {
    throw new Error('old world without a background did not load')
  }

  const background = new Blob([Uint8Array.from([9, 8, 7, 6])], { type: 'image/webp' })
  await writeWorldFile(oldDirectory, { ...oldWorld, imagePrompt: 'night courtyard', background })
  const withBackground = await readLibrary(oldDirectory)
  const stored = withBackground.worlds.find((world) => world.id === 'world_old')
  const storedBytes = new Uint8Array(await (stored?.background?.arrayBuffer() ?? Promise.resolve(new ArrayBuffer(0))))
  if (stored?.imagePrompt !== 'night courtyard' || storedBytes.length !== 4 || storedBytes[0] !== 9) {
    throw new Error('world background was not stored beside world.json')
  }
  if (!(await oldDirectory.readBytes(worldImagePath('book_old', 'world_old')))) {
    throw new Error('background file is missing')
  }
  const longSetting = ['第一纪：学院初立。', '', '家族', '沈氏世代守灯。', '', '剧情转折', '玉牌碎在藏书阁门前。'].join('\n')
  await writeWorldFile(oldDirectory, { ...stored, summary: longSetting })
  const withSetting = await readLibrary(oldDirectory)
  const settingWorld = withSetting.worlds.find((world) => world.id === 'world_old')
  const settingBytes = new Uint8Array(await (settingWorld?.background?.arrayBuffer() ?? Promise.resolve(new ArrayBuffer(0))))
  if (settingWorld?.summary !== longSetting || settingBytes[0] !== 9) {
    throw new Error('long world setting was not stored beside the background')
  }
  const exported = formatWorldState({
    includeRules: false,
    world: settingWorld,
    characters: [],
    places: [],
    recentNodes: [],
  })
  if (!exported.includes('小世界元设定：') || !exported.includes('玉牌碎在藏书阁门前。') || !exported.includes('未包含规则')) {
    throw new Error(`export dropped the long setting:\n${exported}`)
  }
  const oldSummaryWorld = { ...settingWorld, summary: '旧简介还在' }
  const oldExport = formatWorldState({
    includeRules: true,
    world: oldSummaryWorld,
    characters: [],
    places: [],
    recentNodes: [],
  })
  if (!oldExport.includes('小世界元设定：\n旧简介还在') || !oldExport.includes('规则：无')) {
    throw new Error(`old summary was not exported:\n${oldExport}`)
  }

  await db.books.put({ id: 'book_bg', name: '背景书', premise: '', updatedAt: 1 })
  await db.worlds.put({
    id: 'world_bg',
    bookId: 'book_bg',
    name: '背景世界',
    summary: '',
    stage: '',
    goal: '',
    rules: [],
    globalStats: {},
    imagePrompt: '',
    updatedAt: 1,
  })
  await applyProtocol(
    { protocol: 'instance_forge_v1', world_update: { id: 'world_other', image_prompt: 'from protocol' } },
    'world_bg',
  )
  const prompted = await db.worlds.get('world_bg')
  if (prompted?.imagePrompt !== 'from protocol' || prompted.background) {
    throw new Error('protocol image prompt was not stored as text only')
  }
  if (await db.worlds.get('world_other')) throw new Error('protocol created another world for the background prompt')

  const packagedSetting = '第一纪：学院初立。\n\n器物\n铜镜悬在走廊尽头。'
  await db.worlds.put({
    ...(await db.worlds.get('world_bg'))!,
    summary: packagedSetting,
    background: new Blob([Uint8Array.from([4, 5, 6])], { type: 'image/webp' }),
  })
  const zip = await exportArchive()
  const plan = await readArchive(zip)
  const archived = plan.data.worlds.find((world) => world.id === 'world_bg')
  const archivedBytes = new Uint8Array(
    await (archived?.backgroundFile ? plan.images.get(archived.backgroundFile)?.arrayBuffer() : Promise.resolve(new ArrayBuffer(0))) ??
      new ArrayBuffer(0),
  )
  if (archived?.backgroundFile !== 'images/world-world_bg.webp' || archivedBytes[0] !== 4 || archived.summary !== packagedSetting) {
    throw new Error('project package did not keep the world background and setting')
  }
  const cleared = { ...(await db.worlds.get('world_bg'))! }
  delete cleared.background
  cleared.imagePrompt = ''
  cleared.summary = ''
  await db.worlds.put(cleared)
  await applyArchive(plan)
  const restored = await db.worlds.get('world_bg')
  const restoredBytes = new Uint8Array(await (restored?.background?.arrayBuffer() ?? Promise.resolve(new ArrayBuffer(0))))
  if (restored?.imagePrompt !== 'from protocol' || restored.summary !== packagedSetting || restoredBytes[0] !== 4) {
    throw new Error('project package did not restore the world background and setting')
  }

  const ruleDirectory = createMemoryDirectory('规则')
  await ruleDirectory.writeText(
    'forge.json',
    JSON.stringify({ format: 'instanceforge-library', version: 1, updatedAt: 1 }),
  )
  await ruleDirectory.writeText(
    'books/book_rules/book.json',
    JSON.stringify({
      version: 1,
      id: 'book_rules',
      name: '规则书',
      premise: '原文保持不动。\n第二段。',
      updatedAt: 1,
    }),
  )
  await ruleDirectory.writeText(
    'books/book_rules/characters/char_duo.json',
    JSON.stringify({
      version: 1,
      id: 'char_duo',
      bookId: 'book_rules',
      worldId: 'world_a',
      enteredWorldIds: ['world_a', 'world_b'],
      name: '阿楠',
      bio: '守灯的人',
      panel: { 所在: '港口' },
      items: ['铜钥'],
      skills: ['守夜'],
      updatedAt: 1,
    }),
  )
  const ruleLibrary = await readLibrary(ruleDirectory)
  const ruleBook = ruleLibrary.books.find((book) => book.id === 'book_rules')
  const duo = ruleLibrary.characters.find((character) => character.id === 'char_duo')
  if (!ruleBook || ruleBook.premise !== '原文保持不动。\n第二段。' || (ruleBook.rules ?? []).length !== 0) {
    throw new Error('old book without rules did not keep its premise')
  }
  if (!duo || duo.panel['所在'] !== '港口') throw new Error('base panel was cleared')
  if (stateForWorld(duo, 'world_a').panel['所在'] !== '港口' || stateForWorld(duo, 'world_b').panel['所在'] !== '港口') {
    throw new Error('entered worlds did not keep the existing panel')
  }
  await writeBookFile(ruleDirectory, {
    ...ruleBook,
    rules: [{ id: 'rule_fog', text: '雾天不启航', status: 'open' }],
  })
  await writeCharacterFile(ruleDirectory, {
    ...duo,
    worldStates: {
      ...(duo.worldStates ?? {}),
      world_a: { panel: { 所在: '雾港' }, items: ['铜钥'], skills: ['守夜'] },
    },
  })
  const savedRules = await readLibrary(ruleDirectory)
  const savedBook = savedRules.books.find((book) => book.id === 'book_rules')
  const savedDuo = savedRules.characters.find((character) => character.id === 'char_duo')
  if (savedBook?.premise !== '原文保持不动。\n第二段。' || savedBook.rules?.[0]?.text !== '雾天不启航') {
    throw new Error('saving book rules rewrote the premise')
  }
  if (!savedDuo || stateForWorld(savedDuo, 'world_a').panel['所在'] !== '雾港' || stateForWorld(savedDuo, 'world_b').panel['所在'] !== '港口') {
    throw new Error('per-world state was not stored separately')
  }

  await db.books.put(savedBook)
  await db.worlds.put({
    id: 'world_a',
    bookId: 'book_rules',
    name: '雾港',
    summary: '',
    stage: '',
    goal: '',
    rules: [{ id: 'rule_world', text: '小世界规则', status: 'open' }],
    globalStats: {},
    imagePrompt: '',
    updatedAt: 1,
  })
  await db.worlds.put({
    id: 'world_b',
    bookId: 'book_rules',
    name: '干船坞',
    summary: '',
    stage: '',
    goal: '',
    rules: [],
    globalStats: {},
    imagePrompt: '',
    updatedAt: 1,
  })
  await db.characters.put(savedDuo)
  await applyProtocol(
    {
      protocol: 'instance_forge_v1',
      book_rules_add: ['铜钥不能外借'],
      world_update: { id: 'world_other', rules_add: ['另一条小世界规则'] },
      characters_upsert: [{ id: 'char_duo', panel_patch: { 所在: '干船坞' } }],
    },
    'world_b',
  )
  const afterBook = await db.books.get('book_rules')
  const afterWorld = await db.worlds.get('world_a')
  const afterDuo = await db.characters.get('char_duo')
  if (afterBook?.premise !== '原文保持不动。\n第二段。') throw new Error('import rewrote the premise')
  if (!afterBook.rules?.some((rule) => rule.text === '雾天不启航') || !afterBook.rules.some((rule) => rule.text === '铜钥不能外借')) {
    throw new Error('book rules were not appended')
  }
  if (!afterWorld?.rules.some((rule) => rule.text === '小世界规则') || afterWorld.rules.some((rule) => rule.text === '另一条小世界规则')) {
    throw new Error('small-world rules were mixed with book rules')
  }
  const importedWorld = await db.worlds.get('world_b')
  if (!importedWorld?.rules.some((rule) => rule.text === '另一条小世界规则')) {
    throw new Error('current world did not receive its own rule')
  }
  if (!afterDuo || afterDuo.panel['所在'] !== '港口') throw new Error('import changed the base panel')
  if (stateForWorld(afterDuo, 'world_a').panel['所在'] !== '雾港' || stateForWorld(afterDuo, 'world_b').panel['所在'] !== '干船坞') {
    throw new Error('import did not keep the two world states apart')
  }
  const prompt = formatWorldState({
    includeRules: true,
    world: afterWorld,
    premise: afterBook.premise,
    bookRules: afterBook.rules,
    characters: [{ ...afterDuo, ...stateForWorld(afterDuo, 'world_b'), bio: afterDuo.bio, name: afterDuo.name, id: afterDuo.id } as typeof afterDuo],
    places: [],
    recentNodes: [],
  })
  if (!prompt.includes('大世界原设定') || !prompt.includes('原文保持不动') || !prompt.includes('大世界规则') || !prompt.includes('铜钥不能外借')) {
    throw new Error(`export dropped the book setting:\n${prompt}`)
  }
  if (!prompt.includes('所在=干船坞') || prompt.includes('所在=雾港')) {
    throw new Error(`export showed the wrong world state:\n${prompt}`)
  }
  await ensureLibrary()

  const shelf = createMemoryDirectory('书架')
  const thumb = new Blob([Uint8Array.from([3, 3, 3])], { type: 'image/webp' })
  await writeLibrary(shelf, {
    books: [
      { id: 'book_keep', name: '留下的书', premise: '还在', updatedAt: 1 },
      { id: 'book_drop', name: '删掉的书', premise: '要删', updatedAt: 2 },
    ],
    worlds: [
      {
        id: 'world_keep',
        bookId: 'book_keep',
        name: '留下',
        summary: '',
        stage: '',
        goal: '',
        rules: [],
        globalStats: {},
        imagePrompt: '',
        updatedAt: 1,
      },
      {
        id: 'world_drop',
        bookId: 'book_drop',
        name: '删掉',
        summary: '',
        stage: '',
        goal: '',
        rules: [],
        globalStats: {},
        imagePrompt: '',
        background: thumb,
        updatedAt: 2,
      },
    ],
    characters: [
      {
        id: 'char_keep',
        bookId: 'book_keep',
        worldId: 'world_keep',
        enteredWorldIds: ['world_keep'],
        name: '留',
        bio: '',
        panel: {},
        items: [],
        skills: [],
        imagePrompt: '',
        updatedAt: 1,
      },
      {
        id: 'char_drop',
        bookId: 'book_drop',
        worldId: 'world_drop',
        enteredWorldIds: ['world_drop'],
        name: '删',
        bio: '',
        panel: {},
        items: [],
        skills: [],
        imagePrompt: '',
        portrait: thumb,
        updatedAt: 2,
      },
    ],
    places: [
      {
        id: 'place_drop',
        worldId: 'world_drop',
        name: '地点',
        description: '',
        clues: [],
        imagePrompt: '',
        image: thumb,
        updatedAt: 2,
      },
    ],
    storyNodes: [
      {
        id: 'node_drop',
        worldId: 'world_drop',
        sortOrder: 1,
        chapterTitle: '',
        stage: '',
        locationId: null,
        presentCharacterIds: [],
        content: '删掉的正文',
        changeSummary: [],
        nextChoices: [],
        createdAt: 2,
      },
    ],
  })
  await attachLibraryDirectory(shelf)
  await deleteBook('book_drop')
  const left = await shelf.listFiles()
  if (left.some((path) => path.includes('book_drop'))) throw new Error(`deleted book files remained: ${left.join(', ')}`)
  if (!left.some((path) => path.includes('book_keep'))) throw new Error('the other book was removed')
  if (
    (await db.books.get('book_drop')) ||
    (await db.worlds.get('world_drop')) ||
    (await db.characters.get('char_drop')) ||
    (await db.places.get('place_drop')) ||
    (await db.storyNodes.get('node_drop'))
  ) {
    throw new Error('deleted book left rows behind')
  }
  if (!(await db.books.get('book_keep')) || !(await db.worlds.get('world_keep'))) {
    throw new Error('deleting one book removed the other')
  }
  await deleteAllBooks()
  const emptied = await shelf.listFiles()
  if (emptied.some((path) => path.startsWith('books/'))) throw new Error(`shelf files remained: ${emptied.join(', ')}`)
  if ((await db.books.count()) !== 0 || (await db.worlds.count()) !== 0 || (await db.characters.count()) !== 0) {
    throw new Error('clearing the shelf left rows behind')
  }
  switchToBrowserLibrary()

  console.log('library-directory-ok')
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
