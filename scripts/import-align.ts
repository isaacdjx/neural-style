import 'fake-indexeddb/auto'

import { readFileSync } from 'node:fs'

import { db } from '../src/lib/db'
import { excerptStory, formatWorldState } from '../src/protocol/context'
import { diffProtocol } from '../src/protocol/diff'
import { buildExportPrompt } from '../src/protocol/exportPrompt'
import { parseProtocolText } from '../src/protocol/importParser'
import { stateForWorld } from '../src/lib/library'
import { applyProtocol } from '../src/protocol/merge'

const import1 = readFileSync(
  new URL('./fixtures/import-1.txt', import.meta.url),
  'utf8',
)
const import2 = readFileSync(
  new URL('./fixtures/import-2.txt', import.meta.url),
  'utf8',
)

async function main() {
  const chapter = `钟声还没有响。苁蓉停在外院回廊的柱子旁。她看着沈砚手里的灯，问他钟声响过几次。沈砚摇头。`
  const excerpt = excerptStory(chapter, 40)
  if (excerpt.includes('问他') && !excerpt.includes('问他钟声响过几次。')) {
    throw new Error(`excerpt cut a sentence: ${excerpt}`)
  }
  if (!excerpt.includes('（后面还有）')) throw new Error(`excerpt did not mark the rest: ${excerpt}`)

  await db.books.put({
    id: 'book_baidi',
    name: '白帝外院',
    premise: '学院以钟声计时。夜晚十点后，禁止直视走廊尽头的铜镜。',
    updatedAt: 1,
  })
  await db.worlds.put({
    id: 'world_hand',
    bookId: 'book_baidi',
    name: '世界一：白帝学院',
    summary: '外院第一夜，钟声尚未敲响。',
    stage: 'Day 1 · 夜晚',
    goal: '在学院钟声敲响三次前找到离开外院的方法',
    rules: [{ id: 'rule_mirror', text: '夜晚十点后禁止直视走廊尽头的铜镜', status: 'open' }],
    globalStats: { 存活人数: 12, 警戒度: '中' },
    imagePrompt: '',
    updatedAt: 1,
  })
  await db.characters.bulkPut([
    {
      id: 'char_rong',
      bookId: 'book_baidi',
      worldId: 'world_hand',
      enteredWorldIds: ['world_hand'],
      name: '苁蓉',
      bio: '外院弟子，性格冷静，擅长观察细节。',
      panel: {},
      items: [],
      skills: [],
      imagePrompt: '',
      updatedAt: 1,
    },
    {
      id: 'char_shen',
      bookId: 'book_baidi',
      worldId: 'world_hand',
      enteredWorldIds: ['world_hand'],
      name: '沈砚',
      bio: '外院巡夜人，话少，熟悉藏书阁的旧路。',
      panel: {},
      items: [],
      skills: [],
      imagePrompt: '',
      updatedAt: 1,
    },
  ])

  const first = parseProtocolText(import1)
  if (!first.ok) throw new Error(first.error)
  const preview = await diffProtocol(first.data, 'world_hand')
  if (preview.some((entry) => entry.label === '副本名称' || entry.label === '阶段')) {
    throw new Error(`unchanged world fields were marked new: ${JSON.stringify(preview)}`)
  }
  if (!preview.some((entry) => entry.kind === 'add' && entry.after.includes('巡夜人'))) {
    throw new Error('new rule was not shown as an addition')
  }
  if (preview.some((entry) => entry.label === '新建小世界')) throw new Error('existing world was treated as new')

  await applyProtocol(first.data, 'world_hand')
  const worlds = await db.worlds.toArray()
  if (worlds.length !== 1 || worlds[0]?.id !== 'world_hand') throw new Error(`worlds became ${worlds.map((world) => world.id).join(',')}`)
  const rules = worlds[0]?.rules.map((rule) => rule.text) ?? []
  if (!rules.some((rule) => rule.includes('铜镜')) || !rules.some((rule) => rule.includes('巡夜人'))) {
    throw new Error(`rules were replaced: ${rules.join(' | ')}`)
  }
  const names = (await db.characters.toArray()).map((character) => character.name).sort()
  if (names.join(',') !== '沈砚,苁蓉') throw new Error(`characters duplicated: ${names.join(',')}`)
  const story = await db.storyNodes.where('worldId').equals('world_hand').sortBy('sortOrder')
  if (story.length !== 1 || !story[0]?.chapterTitle.includes('第一章')) throw new Error('chapter 1 missed the original world')
  const rong = (await db.characters.toArray()).find((character) => character.name === '苁蓉')
  if (!rong?.externalIds?.includes('char_01')) throw new Error('model id was not remembered')

  const prompt = buildExportPrompt({
    worldState: formatWorldState({
      includeRules: true,
      world: worlds[0] ?? null,
      premise: '学院以钟声计时。夜晚十点后，禁止直视走廊尽头的铜镜。',
      characters: await db.characters.toArray(),
      places: await db.places.toArray(),
      recentNodes: story,
    }),
    instruction: '跟着沈砚离开回廊',
  })
  if (!prompt.includes('大世界原设定') || !prompt.includes('学院以钟声计时')) throw new Error('premise missing')
  if (!prompt.includes('id：world_hand') || !prompt.includes('id：char_rong') || !prompt.includes('沿用')) {
    throw new Error('ids or reuse instruction missing')
  }
  if (prompt.includes('问他') && !prompt.includes('问他钟声响过几次。') && !prompt.includes('（后面还有）')) {
    throw new Error(`story excerpt was cut mid-sentence:\n${prompt}`)
  }

  const second = parseProtocolText(import2)
  if (!second.ok) throw new Error(second.error)
  await applyProtocol(second.data, 'world_hand')
  const after = await db.storyNodes.where('worldId').equals('world_hand').sortBy('sortOrder')
  if (after.length !== 2 || !after[1]?.chapterTitle.includes('第二章')) throw new Error('chapter 2 was not appended')
  if ((await db.characters.toArray()).length !== 2) throw new Error('second import duplicated characters')
  if ((await db.worlds.count()) !== 1) throw new Error('second import created a world')
  const updated = (await db.characters.toArray()).find((character) => character.name === '苁蓉')
  if (!updated || stateForWorld(updated, 'world_hand').panel['理智'] !== 78) {
    throw new Error(`panel was not merged onto 苁蓉 in this world: ${updated?.panel['理智']}`)
  }

  console.log('import-align-ok')
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
