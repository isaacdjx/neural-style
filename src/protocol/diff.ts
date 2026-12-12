import { db } from '@/lib/db'

import { stateForWorld } from '@/lib/library'

import { matchCharacter, resolveWorldId } from './merge'
import type { InstanceForgeV1 } from './schema'

export interface DiffEntry {
  kind: 'add' | 'change' | 'note'
  label: string
  before?: string
  after: string
}

function clip(value: string): string {
  const flat = value.replace(/\s+/g, ' ').trim()
  return flat.length > 80 ? `${flat.slice(0, 80)}…` : flat
}

function pushField(
  entries: DiffEntry[],
  label: string,
  before: string | number | boolean | undefined,
  after: string | number | boolean | undefined,
) {
  if (after === undefined) return
  const next = clip(String(after))
  if (before === undefined) {
    entries.push({ kind: 'add', label, after: next })
    return
  }
  const previous = clip(String(before))
  if (previous !== next) entries.push({ kind: 'change', label, before: previous, after: next })
}

/** 对照当前库计算字段级差异。未变化的字段不返回。 */
export async function diffProtocol(data: InstanceForgeV1, currentWorldId: string | null): Promise<DiffEntry[]> {
  const worldId = resolveWorldId(data, currentWorldId)
  const entries: DiffEntry[] = []
  const world = await db.worlds.get(worldId)
  if (!world) {
    entries.push({ kind: 'add', label: '新建小世界', after: clip(data.world_update?.name ?? worldId) })
  }
  const update = data.world_update
  if (update) {
    pushField(entries, '副本名称', world?.name, update.name)
    pushField(entries, '阶段', world?.stage, update.stage)
    pushField(entries, '目标', world?.goal, update.goal)
    pushField(entries, '元设定', world?.summary, update.summary)
    const knownRules = new Set(world?.rules.map((rule) => rule.text) ?? [])
    for (const rule of update.rules_add ?? []) {
      if (!knownRules.has(rule)) entries.push({ kind: 'add', label: '规则', after: clip(rule) })
    }
    for (const [key, value] of Object.entries(update.global_stats ?? {})) {
      pushField(entries, `全局状态 ${key}`, world?.globalStats[key], value)
    }
    pushField(entries, '背景生图', world?.imagePrompt, update.image_prompt)
  }

  if (data.book_rules_add?.length) {
    const book = world?.bookId ? await db.books.get(world.bookId) : undefined
    const known = new Set((book?.rules ?? []).map((rule) => rule.text))
    for (const rule of data.book_rules_add) {
      if (!known.has(rule)) entries.push({ kind: 'add', label: '大世界规则', after: clip(rule) })
    }
  }

  for (const map of data.maps_upsert ?? []) {
    const place = await db.places.get(map.id)
    const title = map.name ?? place?.name ?? map.id
    pushField(entries, `地点 ${title} / 名称`, place?.name, map.name)
    pushField(entries, `地点 ${title} / 描写`, place?.description, map.description)
    pushField(entries, `地点 ${title} / 生图`, place?.imagePrompt, map.image_prompt)
    if (!place && map.name === undefined) {
      entries.push({ kind: 'add', label: `地点 ${map.id}`, after: '新建' })
    }
  }

  for (const character of data.characters_upsert ?? []) {
    const current = await matchCharacter(character.id, character.name, world?.bookId, worldId)
    if (!current && !character.name?.trim()) {
      entries.push({ kind: 'note', label: `人物 ${character.id}`, after: '没有对应到本书人物，未新建' })
      continue
    }
    const title = character.name ?? current?.name ?? character.id
    const viewed = current ? stateForWorld(current, worldId) : undefined
    pushField(entries, `人物 ${title} / 姓名`, current?.name, character.name)
    pushField(entries, `人物 ${title} / 人物设定`, current?.bio, character.bio)
    pushField(entries, `人物 ${title} / 生图`, current?.imagePrompt, character.image_prompt)
    for (const [key, value] of Object.entries(character.panel_patch ?? {})) {
      pushField(entries, `人物 ${title} / ${key}`, viewed?.panel[key], value)
    }
    for (const item of character.items_add ?? []) {
      if (!viewed?.items.includes(item)) {
        entries.push({ kind: 'add', label: `人物 ${title} / 物品`, after: clip(item) })
      }
    }
    if (!current && character.name === undefined) {
      entries.push({ kind: 'add', label: `人物 ${character.id}`, after: '新建' })
    }
  }

  const story = data.story_append
  if (story) {
    const current = await db.storyNodes.get(story.id)
    const title = story.chapter_title ?? current?.chapterTitle ?? story.id
    pushField(entries, `剧情 ${title} / 标题`, current?.chapterTitle, story.chapter_title)
    pushField(entries, `剧情 ${title} / 正文`, current?.content, story.content)
    if (!current && story.chapter_title === undefined) {
      entries.push({ kind: 'add', label: `剧情 ${story.id}`, after: clip(story.content) })
    }
  }

  return entries
}
