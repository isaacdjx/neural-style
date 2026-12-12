import 'fake-indexeddb/auto'

import { db } from '../src/lib/db'
import { stateForWorld } from '../src/lib/library'
import { formatWorldState } from '../src/protocol/context'
import { diffProtocol } from '../src/protocol/diff'
import { buildBookSettingPrompt, buildExportPrompt, buildWorldSettingPrompt } from '../src/protocol/exportPrompt'
import { applyProtocol } from '../src/protocol/merge'
import { commitImport, undoLatest } from '../src/protocol/snapshot'

async function main() {
  await db.delete()
  await db.open()
  const premise = '旧的大世界设定还在。\n灯塔每三声换一次颜色。'
  await db.books.put({
    id: 'book_star',
    name: '星港手记',
    premise,
    rules: [{ id: 'rule_old', text: '雾天不启航', status: 'open' }],
    updatedAt: 1,
  })
  await db.worlds.put({
    id: 'world_fog',
    bookId: 'book_star',
    name: '雾港',
    summary: '雾港的元设定原文。',
    stage: '',
    goal: '',
    rules: [],
    globalStats: {},
    imagePrompt: 'harbor at night, warm fog',
    updatedAt: 1,
  })
  await db.characters.put({
    id: 'char_nan',
    bookId: 'book_star',
    worldId: 'world_fog',
    enteredWorldIds: ['world_fog'],
    name: '阿楠',
    bio: '守灯的人',
    panel: { 所在: '港口' },
    items: ['铜钥'],
    skills: [],
    worldStates: { world_fog: { panel: { 所在: '雾港' }, items: ['铜钥'], skills: [] } },
    imagePrompt: 'lighthouse keeper',
    updatedAt: 1,
  })

  const storyPrompt = buildExportPrompt({
    worldState: formatWorldState({
      includeRules: true,
      world: (await db.worlds.get('world_fog')) ?? null,
      premise,
      bookRules: [{ id: 'rule_old', text: '雾天不启航', status: 'open' }],
      characters: [],
      places: [],
      recentNodes: [],
    }),
    instruction: '船靠岸',
  })
  if (storyPrompt.includes('副本流互动小说的数据引擎')) throw new Error('story prompt still sounds like a dungeon')
  if (!storyPrompt.includes('元设定') || !storyPrompt.includes('story_append.content') || !storyPrompt.includes('image_prompt')) {
    throw new Error('story prompt lost the protocol requirements')
  }
  if (!storyPrompt.includes('背景生图：harbor at night, warm fog') || !storyPrompt.includes('船靠岸')) {
    throw new Error(`story prompt missing background or instruction:\n${storyPrompt}`)
  }

  const bookPrompt = buildBookSettingPrompt({
    worldState: '大世界原设定：\n' + premise,
    instruction: '补一个守塔人',
  })
  if (!bookPrompt.includes(premise) || !bookPrompt.includes('不要输出 `book_premise`') || !bookPrompt.includes('补一个守塔人')) {
    throw new Error('book prompt is incomplete')
  }
  const worldPrompt = buildWorldSettingPrompt({ worldState: '小世界元设定：\n雾港的元设定原文。', instruction: '加一座灯塔' })
  if (!worldPrompt.includes('雾港的元设定原文') || !worldPrompt.includes('image_prompt') || worldPrompt.includes('story_append.content 为本次')) {
    throw new Error('world setting prompt is incomplete')
  }

  const silent = await diffProtocol(
    { protocol: 'instance_forge_v1', book_rules_add: ['铜钥不能外借'] },
    null,
    'book_star',
  )
  if (silent.some((entry) => entry.label === '大世界元设定')) throw new Error('rules-only import marked the premise as changed')
  await applyProtocol({ protocol: 'instance_forge_v1', book_rules_add: ['铜钥不能外借'] }, null, 'book_star')
  const afterRules = await db.books.get('book_star')
  if (afterRules?.premise !== premise || !afterRules.rules?.some((rule) => rule.text === '铜钥不能外借')) {
    throw new Error('book rules import rewrote or dropped the premise')
  }

  const rewrite = await diffProtocol(
    { protocol: 'instance_forge_v1', book_premise: '整篇被换成新的。' },
    null,
    'book_star',
  )
  const premiseDiff = rewrite.find((entry) => entry.label === '大世界元设定')
  if (premiseDiff?.kind !== 'change' || !premiseDiff.before?.includes('旧的大世界设定还在') || premiseDiff.after !== '整篇被换成新的。') {
    throw new Error(`premise rewrite was not visible: ${JSON.stringify(premiseDiff)}`)
  }

  await commitImport(
    {
      protocol: 'instance_forge_v1',
      book_premise: '整篇被换成新的。',
      characters_upsert: [{ id: 'char_new', name: '周晚', bio: '看潮汐的人' }],
    },
    null,
    'book_star',
  )
  if ((await db.books.get('book_star'))?.premise !== '整篇被换成新的。') throw new Error('confirmed premise was not written')
  const created = await db.characters.get('char_new')
  if (!created || created.bookId !== 'book_star' || created.enteredWorldIds.length !== 0) {
    throw new Error('new book character was attached to a world')
  }
  if ((await db.worlds.get('world_fog'))?.summary !== '雾港的元设定原文。') throw new Error('book import changed the small world')
  await undoLatest('book:book_star')
  if ((await db.books.get('book_star'))?.premise !== premise) throw new Error('undo did not restore the premise')
  if (await db.characters.get('char_new')) throw new Error('undo left the new character')
  if ((await db.characters.get('char_nan'))?.bio !== '守灯的人') throw new Error('undo changed an existing character')

  await applyProtocol(
    {
      protocol: 'instance_forge_v1',
      world_update: { id: 'world_other', image_prompt: 'dry dock at dawn' },
      characters_upsert: [{ id: 'char_nan', panel_patch: { 所在: '干船坞' } }],
    },
    'world_fog',
    'book_star',
  )
  const world = await db.worlds.get('world_fog')
  const character = await db.characters.get('char_nan')
  if (world?.summary !== '雾港的元设定原文。' || world.imagePrompt !== 'dry dock at dawn') {
    throw new Error('world setting import did not keep the text or store the prompt')
  }
  if (!character || stateForWorld(character, 'world_fog').panel['所在'] !== '干船坞' || character.panel['所在'] !== '港口') {
    throw new Error('character state leaked into the book-level panel')
  }
  if (await db.worlds.get('world_other')) throw new Error('import created another world')

  console.log('setting-prompts-ok')
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
