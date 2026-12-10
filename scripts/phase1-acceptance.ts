import 'fake-indexeddb/auto'

import { db } from '../src/lib/db'
import { applyProtocol } from '../src/protocol/merge'
import { parseProtocolText } from '../src/protocol/importParser'
import { buildExportPrompt } from '../src/protocol/exportPrompt'
import { formatWorldState } from '../src/protocol/context'

const sample = `前面有一句废话。
\`\`\`json
{
  "protocol": "instance_forge_v1",
  "world_update": {
    "id": "world_01",
    "name": "世界一：白帝学院",
    "stage": "Day 1 · 夜晚",
    "goal": "在学院钟声敲响三次前找到离开外院的方法",
    "rules_add": ["夜晚十点后禁止直视走廊尽头的铜镜"],
    "global_stats": { "存活人数": 12, "警戒度": "中", },
  },
  "maps_upsert": [
    {
      "id": "map_01",
      "name": "外院藏书阁",
      "description": "三层木质建筑，空气中有旧纸和铁锈味...",
      "image_prompt": "ancient Chinese academy library at night"
    }
  ],
  "characters_upsert": [
    {
      "id": "char_01",
      "name": "苁蓉",
      "bio": "外院弟子，性格冷静，擅长观察细节。",
      "panel_patch": { "身份": "外院弟子", "当前状态": "轻微警觉", "理智": 85 },
      "items_add": ["残缺的门禁玉牌"],
      "image_prompt": "anime style character portrait"
    }
  ],
  "story_append": {
    "id": "node_001",
    "chapter_title": "第一章：夜半钟声",
    "stage": "Day 1 · 夜晚",
    "location_id": "map_01",
    "present_character_ids": ["char_01"],
    "content": "钟声响了。**苁蓉**站在藏书阁门口。",
    "change_summary": ["解锁地点：外院藏书阁"],
    "next_choices": ["推开二楼暗门"]
  }
}
\`\`\`
后面也有废话。`

async function reset() {
  await db.delete()
  await db.open()
}

async function main() {
  await reset()
  const parsed = parseProtocolText(sample)
  if (!parsed.ok) throw new Error(parsed.error)

  const beforePlaces = await db.places.count()
  if (beforePlaces !== 0) throw new Error('cancel path touched the database before apply')

  const worldId = await applyProtocol(parsed.data, null)
  if (worldId !== 'world_01') throw new Error('world id mismatch')

  const world = await db.worlds.get('world_01')
  if (world?.name !== '世界一：白帝学院') throw new Error('world name missing')
  if (world.globalStats['存活人数'] !== 12) throw new Error('stat missing')
  if ((await db.places.get('map_01'))?.name !== '外院藏书阁') throw new Error('place missing')
  const character = await db.characters.get('char_01')
  if (character?.panel['理智'] !== 85) throw new Error('panel missing')
  if (!character.items.includes('残缺的门禁玉牌')) throw new Error('item missing')
  if (character.skills.length !== 0) throw new Error('skills should stay local and empty')
  const nodes = await db.storyNodes.where('worldId').equals('world_01').sortBy('sortOrder')
  if (nodes.length !== 1 || nodes[0]?.chapterTitle !== '第一章：夜半钟声') throw new Error('story missing')

  const prompt = buildExportPrompt({
    worldState: formatWorldState({
      includeRules: true,
      world,
      characters: [character],
      places: [await db.places.get('map_01')].filter((place) => place !== undefined),
      recentNodes: nodes,
    }),
    instruction: '推开暗门',
  })
  for (const line of ['必须仅输出一个合法的 JSON', 'instance_forge_v1', 'story_append.content', 'image_prompt']) {
    if (!prompt.includes(line)) throw new Error(`prompt missing ${line}`)
  }
  if (prompt.includes('{{自动注入') || !prompt.includes('推开暗门') || !prompt.includes('白帝学院')) {
    throw new Error('prompt placeholders were not replaced')
  }

  const second = parseProtocolText(sample)
  if (!second.ok) throw new Error(second.error)
  await applyProtocol(second.data, 'world_01')
  const rules = (await db.worlds.get('world_01'))?.rules ?? []
  if (rules.length !== 1) throw new Error('duplicate rule was appended')
  if ((await db.storyNodes.count()) !== 1) throw new Error('story id was duplicated')

  console.log('phase1-acceptance-ok')
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
