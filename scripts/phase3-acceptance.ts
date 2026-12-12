import 'fake-indexeddb/auto'

import JSZip from 'jszip'

import { db } from '../src/lib/db'
import { stateForWorld } from '../src/lib/library'
import { applyArchive, exportArchive, readArchive } from '../src/protocol/archive'
import { diffProtocol } from '../src/protocol/diff'
import { parseProtocolText } from '../src/protocol/importParser'
import { commitImport, undoLatest } from '../src/protocol/snapshot'

const sample = `\`\`\`json
{
  "protocol": "instance_forge_v1",
  "world_update": { "id": "world_01", "name": "世界一：白帝学院", "rules_add": ["不要直视铜镜"] },
  "characters_upsert": [{ "id": "char_01", "name": "苁蓉", "panel_patch": { "理智": 85 } }],
  "story_append": { "id": "node_001", "chapter_title": "夜半", "content": "钟声响了。" }
}
\`\`\``

async function reset() {
  await db.delete()
  await db.open()
}

async function main() {
  await reset()
  const parsed = parseProtocolText(sample)
  if (!parsed.ok) throw new Error(parsed.error)
  await commitImport(parsed.data, null)
  if ((await db.characters.get('char_01'))?.panel['理智'] !== 85) throw new Error('initial import failed')

  const patch = structuredClone(parsed.data)
  const character = patch.characters_upsert?.[0]
  if (!character) throw new Error('missing character')
  character.panel_patch = { 理智: 70 }
  const entries = await diffProtocol(patch, 'world_01')
  const sanity = entries.find((entry) => entry.label.includes('理智'))
  if (sanity?.kind !== 'change' || sanity.before !== '85' || sanity.after !== '70') {
    throw new Error(`diff was ${JSON.stringify(sanity)}`)
  }
  if ((await db.characters.get('char_01'))?.panel['理智'] !== 85) throw new Error('diff wrote data')

  const unchanged = await diffProtocol(parsed.data, 'world_01')
  if (unchanged.some((entry) => entry.label.includes('理智') || entry.label === '规则')) {
    throw new Error(`unchanged fields leaked: ${JSON.stringify(unchanged)}`)
  }

  await commitImport(patch, 'world_01')
  const patched = await db.characters.get('char_01')
  if (!patched || stateForWorld(patched, 'world_01').panel['理智'] !== 70) throw new Error('patch was not saved')
  await undoLatest('world_01')
  const undone = await db.characters.get('char_01')
  if (!undone || stateForWorld(undone, 'world_01').panel['理智'] !== 85) throw new Error('undo did not restore')

  const originalAdd = db.snapshots.add.bind(db.snapshots)
  db.snapshots.add = () => Promise.reject(new Error('snapshot failed'))
  let threw = false
  try {
    await commitImport(patch, 'world_01')
  } catch {
    threw = true
  }
  db.snapshots.add = originalAdd
  if (!threw) throw new Error('snapshot failure did not abort')
  if ((await db.characters.get('char_01'))?.panel['理智'] !== 85) throw new Error('failed snapshot still wrote')

  await db.characters.update('char_01', {
    portrait: new Blob([Uint8Array.from([1, 2, 3, 4])], { type: 'image/webp' }),
  })
  const packed = await exportArchive()
  await reset()
  if ((await db.worlds.count()) !== 0) throw new Error('database was not cleared')
  const plan = await readArchive(packed)
  if (!plan.summary.some((line) => line.includes('新增副本'))) throw new Error(plan.summary.join(','))
  await applyArchive(plan)
  const restored = await db.characters.get('char_01')
  const story = await db.storyNodes.get('node_001')
  if (restored?.name !== '苁蓉' || story?.content !== '钟声响了。' || !restored.portrait) {
    throw new Error('zip roundtrip lost data')
  }
  const bytes = new Uint8Array(await restored.portrait.arrayBuffer())
  if (bytes.length !== 4 || bytes[0] !== 1) throw new Error('portrait bytes changed')

  const beforeBad = await db.worlds.count()
  const bad = new JSZip()
  bad.file(
    'instanceforge.json',
    JSON.stringify({
      version: 1,
      worlds: [
        {
          id: 'world_bad',
          name: '坏档',
          summary: '',
          stage: '',
          goal: '',
          rules: [],
          globalStats: {},
          updatedAt: 1,
        },
      ],
      places: [],
      characters: [
        {
          id: 'char_bad',
          worldId: 'world_bad',
          name: '缺图',
          bio: '',
          panel: {},
          items: [],
          skills: [],
          imagePrompt: '',
          updatedAt: 1,
          portraitFile: 'images/missing.webp',
        },
      ],
      storyNodes: [],
    }),
  )
  let badError = ''
  try {
    await readArchive(await bad.generateAsync({ type: 'blob' }))
  } catch (error) {
    badError = error instanceof Error ? error.message : ''
  }
  if (!badError.includes('缺少图片')) throw new Error(`bad zip error was ${badError}`)
  if ((await db.worlds.count()) !== beforeBad) throw new Error('bad zip wrote data')

  const empty = new JSZip()
  empty.file('readme.txt', 'no json')
  let emptyError = ''
  try {
    await readArchive(await empty.generateAsync({ type: 'blob' }))
  } catch (error) {
    emptyError = error instanceof Error ? error.message : ''
  }
  if (!emptyError.includes('instanceforge.json')) throw new Error(emptyError)

  console.log('phase3-acceptance-ok')
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
