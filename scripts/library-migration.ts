import 'fake-indexeddb/auto'

import Dexie from 'dexie'

import { db, MIGRATED_BOOK_NAME } from '../src/lib/db'
import { ensureLibrary } from '../src/lib/library'

async function seedLegacy() {
  const legacy = new Dexie('instanceforge')
  legacy.version(1).stores({
    worlds: 'id, updatedAt',
    places: 'id, worldId, updatedAt',
    characters: 'id, worldId, name, updatedAt',
    storyNodes: 'id, worldId, sortOrder, createdAt',
    snapshots: 'id, worldId, createdAt',
  })
  await legacy.open()
  await legacy.table('worlds').add({
    id: 'world_tianlong',
    name: '天龙',
    summary: '乔峰的江湖',
    stage: '聚贤庄之前',
    goal: '查明身世',
    rules: [{ id: 'rule_1', text: '降龙十八掌不以伤人为先', status: 'open' }],
    globalStats: { 声望: '高' },
    updatedAt: 1,
  })
  await legacy.table('characters').add({
    id: 'char_qiao',
    worldId: 'world_tianlong',
    name: '乔峰',
    bio: '丐帮帮主',
    panel: { 内力: 100 },
    items: ['打狗棒'],
    skills: ['降龙十八掌'],
    imagePrompt: '',
    updatedAt: 1,
  })
  await legacy.table('places').add({
    id: 'place_1',
    worldId: 'world_tianlong',
    name: '聚贤庄',
    description: '',
    clues: [],
    imagePrompt: '',
    updatedAt: 1,
  })
  await legacy.table('storyNodes').add({
    id: 'node_1',
    worldId: 'world_tianlong',
    sortOrder: 1,
    chapterTitle: '杏子林',
    stage: '',
    locationId: null,
    presentCharacterIds: ['char_qiao'],
    content: '乔峰到了。',
    changeSummary: [],
    nextChoices: [],
    createdAt: 1,
  })
  legacy.close()
}

async function main() {
  await seedLegacy()
  await db.open()

  const books = await db.books.toArray()
  if (books.length !== 1 || books[0]?.name !== MIGRATED_BOOK_NAME) {
    throw new Error(`migrated book was ${JSON.stringify(books)}`)
  }
  const bookId = books[0].id
  const world = await db.worlds.get('world_tianlong')
  if (!world || world.name !== '天龙' || world.bookId !== bookId) {
    throw new Error(`天龙 was not kept under the book: ${JSON.stringify(world)}`)
  }
  if (world.rules[0]?.text !== '降龙十八掌不以伤人为先' || world.globalStats['声望'] !== '高') {
    throw new Error('world meta was dropped')
  }
  const character = await db.characters.get('char_qiao')
  if (
    !character ||
    character.bookId !== bookId ||
    character.name !== '乔峰' ||
    !character.enteredWorldIds.includes('world_tianlong') ||
    character.panel['内力'] !== 100 ||
    !character.skills.includes('降龙十八掌')
  ) {
    throw new Error(`character migration failed: ${JSON.stringify(character)}`)
  }
  const place = await db.places.get('place_1')
  const node = await db.storyNodes.get('node_1')
  if (place?.name !== '聚贤庄' || node?.content !== '乔峰到了。') {
    throw new Error('place or story was dropped')
  }

  await db.worlds.add({
    id: 'world_orphan',
    bookId: '',
    name: '散落副本',
    summary: '',
    stage: '',
    goal: '',
    rules: [],
    globalStats: {},
    imagePrompt: '',
    updatedAt: 2,
  })
  await ensureLibrary()
  const orphan = await db.worlds.get('world_orphan')
  const booksAfter = await db.books.toArray()
  if (booksAfter.length !== 1 || orphan?.bookId !== bookId) {
    throw new Error(`orphan world was not attached to the existing book: ${JSON.stringify(orphan)}`)
  }

  console.log('library-migration-ok')
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
