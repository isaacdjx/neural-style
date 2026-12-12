import { db, type Character, type Place, type World, type WorldRule } from '@/lib/db'
import { createId } from '@/lib/ids'
import { ensureBookId, isInWorld, stateForWorld } from '@/lib/library'

import type { InstanceForgeV1 } from './schema'

export function mergePanel(
  current: Record<string, string | number | boolean>,
  patch: Record<string, string | number | boolean> | undefined,
): Record<string, string | number | boolean> {
  if (!patch) return { ...current }
  return { ...current, ...patch }
}

/** 手动保存面板：变更走 mergePanel，被删掉的键才会移除。 */
export function applyPanelEdits(
  current: Record<string, string | number | boolean>,
  next: Record<string, string | number | boolean>,
): Record<string, string | number | boolean> {
  const patch: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(next)) {
    if (current[key] !== value) patch[key] = value
  }
  const merged = mergePanel(current, patch)
  for (const key of Object.keys(merged)) {
    if (!(key in next)) delete merged[key]
  }
  return merged
}

export function mergeItems(current: string[], add: string[] | undefined): string[] {
  if (!add || add.length === 0) return [...current]
  const next = [...current]
  for (const item of add) {
    if (!next.includes(item)) next.push(item)
  }
  return next
}

export function resolveWorldId(data: InstanceForgeV1, currentWorldId: string | null): string | null {
  if (currentWorldId) return currentWorldId
  if (data.world_update?.id) return data.world_update.id
  return null
}

/** 先认 id，再认曾经合并过的外部 id，最后认同一本书里的同名人物。 */
export async function matchCharacter(
  incomingId: string,
  name: string | undefined,
  bookId: string | undefined,
  worldId: string,
): Promise<Character | undefined> {
  const byId = await db.characters.get(incomingId)
  if (byId) return byId
  if (!bookId) return undefined
  const roster = await db.characters.where('bookId').equals(bookId).toArray()
  const byAlias = roster.find((character) => character.externalIds?.includes(incomingId))
  if (byAlias) return byAlias
  const trimmed = name?.trim()
  if (!trimmed) return undefined
  const sameName = roster.filter((character) => character.name.trim() === trimmed)
  return sameName.find((character) => isInWorld(character, worldId)) ?? sameName[0]
}

function appendRules(current: WorldRule[], additions: string[] | undefined): WorldRule[] {
  if (!additions || additions.length === 0) return current
  const known = new Set(current.map((rule) => rule.text))
  const next = [...current]
  for (const text of additions) {
    if (known.has(text)) continue
    known.add(text)
    next.push({ id: createId('rule'), text, status: 'open' })
  }
  return next
}

/**
 * 按 id 增量合并。未出现的字段、技能和图片 Blob 保持原样。
 * 调用方负责在确认后才调用。
 */
export async function applyProtocol(
  data: InstanceForgeV1,
  currentWorldId: string | null,
  currentBookId: string | null = null,
): Promise<string> {
  const worldId = resolveWorldId(data, currentWorldId)
  const now = Date.now()

  await db.transaction('rw', db.books, db.worlds, db.places, db.characters, db.storyNodes, async () => {
    const update = data.world_update
    const existing = worldId ? await db.worlds.get(worldId) : undefined
    const bookId = worldId ? await ensureBookId(currentWorldId, existing?.bookId) : currentBookId
    if (!bookId) throw new Error('没有可写入的书籍。请先打开一本书。')
    if (worldId && !existing) {
      const created: World = {
        id: worldId,
        bookId,
        name: update?.name ?? '未命名副本',
        summary: update?.summary ?? '',
        stage: update?.stage ?? '',
        goal: update?.goal ?? '',
        rules: appendRules([], update?.rules_add),
        globalStats: { ...(update?.global_stats ?? {}) },
        imagePrompt: update?.image_prompt ?? '',
        updatedAt: now,
      }
      await db.worlds.put(created)
    } else if (existing && (update || !existing.bookId)) {
      const next: World = {
        ...existing,
        bookId,
        name: update?.name ?? existing.name,
        summary: update?.summary ?? existing.summary,
        stage: update?.stage ?? existing.stage,
        goal: update?.goal ?? existing.goal,
        rules: appendRules(existing.rules, update?.rules_add),
        globalStats: update?.global_stats
          ? { ...existing.globalStats, ...update.global_stats }
          : existing.globalStats,
        imagePrompt: update?.image_prompt ?? existing.imagePrompt ?? '',
        updatedAt: now,
      }
      await db.worlds.put(next)
    }

    if (worldId) {
    for (const map of data.maps_upsert ?? []) {
      const prev = await db.places.get(map.id)
      if (!prev) {
        const created: Place = {
          id: map.id,
          worldId,
          name: map.name ?? '未命名地点',
          description: map.description ?? '',
          clues: [],
          imagePrompt: map.image_prompt ?? '',
          updatedAt: now,
        }
        await db.places.put(created)
      } else {
        const next: Place = {
          ...prev,
          name: map.name ?? prev.name,
          description: map.description ?? prev.description,
          imagePrompt: map.image_prompt ?? prev.imagePrompt,
          updatedAt: now,
        }
        await db.places.put(next)
      }
    }
    }

    const book = await db.books.get(bookId)
    if (book) {
      const premise = typeof data.book_premise === 'string' ? data.book_premise : book.premise
      const rules = appendRules(book.rules ?? [], data.book_rules_add)
      const rulesChanged = rules.length !== (book.rules ?? []).length
      if (premise !== book.premise || rulesChanged) {
        await db.books.put({ ...book, premise, rules, updatedAt: now })
      }
    }

    const worldRecord = worldId ? await db.worlds.get(worldId) : undefined
    const characterBookId = worldRecord?.bookId ?? bookId
    const idMap = new Map<string, string>()
    for (const character of data.characters_upsert ?? []) {
      const prev = await matchCharacter(character.id, character.name, characterBookId, worldId ?? '')
      if (!prev && !character.name?.trim()) continue
      const targetId = prev?.id ?? character.id
      if (targetId !== character.id) idMap.set(character.id, targetId)
      const aliases = new Set(prev?.externalIds ?? [])
      if (character.id !== targetId) aliases.add(character.id)
      if (!prev) {
        const panel = mergePanel({}, character.panel_patch)
        const items = mergeItems([], character.items_add)
        const created: Character = {
          id: targetId,
          bookId: characterBookId,
          worldId: worldId ?? '',
          enteredWorldIds: worldId ? [worldId] : [],
          name: character.name ?? '未命名人物',
          bio: character.bio ?? '',
          panel,
          items,
          skills: [],
          worldStates: worldId ? { [worldId]: { panel, items, skills: [] } } : undefined,
          imagePrompt: character.image_prompt ?? '',
          externalIds: [...aliases],
          updatedAt: now,
        }
        await db.characters.put(created)
      } else if (worldId) {
        const entered = new Set(
          Array.isArray(prev.enteredWorldIds) ? prev.enteredWorldIds : prev.worldId ? [prev.worldId] : [],
        )
        entered.add(worldId)
        const current = stateForWorld(prev, worldId)
        const nextState = {
          panel: mergePanel(current.panel, character.panel_patch),
          items: mergeItems(current.items, character.items_add),
          skills: [...current.skills],
        }
        const next: Character = {
          ...prev,
          bookId: prev.bookId || characterBookId,
          worldId: prev.worldId || worldId,
          enteredWorldIds: [...entered],
          name: character.name ?? prev.name,
          bio: character.bio ?? prev.bio,
          worldStates: { ...(prev.worldStates ?? {}), [worldId]: nextState },
          imagePrompt: character.image_prompt ?? prev.imagePrompt,
          externalIds: [...aliases],
          updatedAt: now,
        }
        await db.characters.put(next)
      } else {
        const next: Character = {
          ...prev,
          bookId: prev.bookId || characterBookId,
          name: character.name ?? prev.name,
          bio: character.bio ?? prev.bio,
          panel: mergePanel(prev.panel, character.panel_patch),
          items: mergeItems(prev.items, character.items_add),
          imagePrompt: character.image_prompt ?? prev.imagePrompt,
          externalIds: [...aliases],
          updatedAt: now,
        }
        await db.characters.put(next)
      }
    }

    const story = data.story_append
    if (worldId && story) {
      const prev = await db.storyNodes.get(story.id)
      if (!prev) {
        const existingNodes = await db.storyNodes.where('worldId').equals(worldId).toArray()
        const maxOrder = existingNodes.reduce((max, node) => Math.max(max, node.sortOrder), 0)
        await db.storyNodes.put({
          id: story.id,
          worldId,
          sortOrder: maxOrder + 1,
          chapterTitle: story.chapter_title ?? '',
          stage: story.stage ?? '',
          locationId: story.location_id ?? null,
          presentCharacterIds: (story.present_character_ids ?? []).map((id) => idMap.get(id) ?? id),
          content: story.content,
          changeSummary: story.change_summary ?? [],
          nextChoices: story.next_choices ?? [],
          createdAt: now,
        })
      } else {
        await db.storyNodes.put({
          ...prev,
          chapterTitle: story.chapter_title ?? prev.chapterTitle,
          stage: story.stage ?? prev.stage,
          locationId: story.location_id ?? prev.locationId,
          presentCharacterIds: story.present_character_ids
            ? story.present_character_ids.map((id) => idMap.get(id) ?? id)
            : prev.presentCharacterIds,
          content: story.content,
          changeSummary: story.change_summary ?? prev.changeSummary,
          nextChoices: story.next_choices ?? prev.nextChoices,
        })
      }
    }
  })

  return worldId ?? ''
}
