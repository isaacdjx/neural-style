import { db, type Character, type Place, type StoryNode, type World } from '@/lib/db'
import { createId } from '@/lib/ids'
import { charactersInWorld, ensureLibrary } from '@/lib/library'

import { applyProtocol, resolveWorldId } from './merge'
import type { InstanceForgeV1 } from './schema'

interface SnapshotPayload {
  world: World | null
  places: Place[]
  characters: Character[]
  storyNodes: StoryNode[]
}

function isPayload(value: unknown): value is SnapshotPayload {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<SnapshotPayload>
  return Array.isArray(record.places) && Array.isArray(record.characters) && Array.isArray(record.storyNodes)
}

function normalizeCharacter(character: Character): Character {
  const entered = Array.isArray(character.enteredWorldIds)
    ? character.enteredWorldIds
    : character.worldId
      ? [character.worldId]
      : []
  return { ...character, bookId: character.bookId ?? '', enteredWorldIds: entered }
}

export async function captureSnapshot(worldId: string, label: string): Promise<void> {
  const world = (await db.worlds.get(worldId)) ?? null
  const places = world ? await db.places.where('worldId').equals(worldId).toArray() : []
  const characters = world ? await charactersInWorld(worldId) : []
  const storyNodes = world ? await db.storyNodes.where('worldId').equals(worldId).sortBy('sortOrder') : []
  await db.snapshots.add({
    id: createId('snap'),
    worldId,
    label,
    createdAt: Date.now(),
    payload: { world, places, characters, storyNodes },
  })
}

async function replaceChildren<T extends { id: string }>(
  current: T[],
  next: T[],
  put: (row: T) => Promise<unknown>,
  remove: (id: string) => Promise<unknown>,
) {
  const keep = new Set(next.map((row) => row.id))
  for (const row of current) {
    if (!keep.has(row.id)) await remove(row.id)
  }
  for (const row of next) await put(row)
}

export async function undoLatest(worldId: string): Promise<void> {
  const snaps = await db.snapshots.where('worldId').equals(worldId).sortBy('createdAt')
  const latest = snaps.at(-1)
  if (!latest) throw new Error('没有可撤销的导入')
  if (!isPayload(latest.payload)) throw new Error('快照已损坏，没有恢复数据')
  const payload = latest.payload

  await db.transaction('rw', db.worlds, db.places, db.characters, db.storyNodes, db.snapshots, async () => {
    if (payload.world) await db.worlds.put(payload.world)
    else await db.worlds.delete(worldId)

    await replaceChildren(
      await db.places.where('worldId').equals(worldId).toArray(),
      payload.places,
      (row) => db.places.put(row),
      (id) => db.places.delete(id),
    )
    const currentCharacters = await charactersInWorld(worldId)
    const keptCharacters = new Set(payload.characters.map((character) => character.id))
    for (const character of currentCharacters) {
      if (keptCharacters.has(character.id)) continue
      const entered = (character.enteredWorldIds ?? []).filter((id) => id !== worldId)
      if (entered.length === 0 && (!character.worldId || character.worldId === worldId)) {
        await db.characters.delete(character.id)
      } else {
        await db.characters.update(character.id, {
          enteredWorldIds: entered,
          worldId: character.worldId === worldId ? (entered[0] ?? '') : character.worldId,
        })
      }
    }
    for (const character of payload.characters) await db.characters.put(normalizeCharacter(character))
    await replaceChildren(
      await db.storyNodes.where('worldId').equals(worldId).toArray(),
      payload.storyNodes,
      (row) => db.storyNodes.put(row),
      (id) => db.storyNodes.delete(id),
    )
    await db.snapshots.delete(latest.id)
  })
  await ensureLibrary()
}

/** 先写快照。快照失败时不会写入新数据。 */
export async function commitImport(data: InstanceForgeV1, currentWorldId: string | null): Promise<string> {
  const worldId = resolveWorldId(data, currentWorldId)
  await captureSnapshot(worldId, '导入前')
  try {
    return await applyProtocol(data, currentWorldId)
  } catch (error) {
    const snaps = await db.snapshots.where('worldId').equals(worldId).sortBy('createdAt')
    const latest = snaps.at(-1)
    if (latest?.label === '导入前') await db.snapshots.delete(latest.id)
    throw error
  }
}
