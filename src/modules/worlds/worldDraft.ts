import { type World, type WorldRule } from '@/lib/db'
import { createId } from '@/lib/ids'
import { parseStat } from '@/lib/values'

export interface StatRow {
  key: string
  value: string
}

export interface WorldDraft {
  name: string
  summary: string
  stage: string
  goal: string
  rulesText: string
  stats: StatRow[]
}

export function emptyWorldDraft(): WorldDraft {
  return { name: '', summary: '', stage: '', goal: '', rulesText: '', stats: [{ key: '', value: '' }] }
}

export function draftFromWorld(world: World): WorldDraft {
  const stats = Object.entries(world.globalStats).map(([key, value]) => ({ key, value: String(value) }))
  return {
    name: world.name,
    summary: world.summary ?? '',
    stage: world.stage,
    goal: world.goal,
    rulesText: world.rules.map((rule) => rule.text).join('\n'),
    stats: stats.length > 0 ? stats : [{ key: '', value: '' }],
  }
}

export function rulesFromDraft(text: string, previous: WorldRule[]): WorldRule[] {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const used = new Set<string>()
  return lines.map((line) => {
    const existing = previous.find((rule) => rule.text === line && !used.has(rule.id))
    if (existing) {
      used.add(existing.id)
      return existing
    }
    return { id: createId('rule'), text: line, status: 'open' as const }
  })
}

export function statsFromDraft(stats: StatRow[]): Record<string, string | number> {
  const globalStats: Record<string, string | number> = {}
  for (const row of stats) {
    const key = row.key.trim()
    if (!key) continue
    globalStats[key] = parseStat(row.value)
  }
  return globalStats
}

export function applyDraft(latest: World, draft: WorldDraft): World {
  return {
    ...latest,
    name: draft.name.trim() || latest.name,
    summary: draft.summary.trim(),
    stage: draft.stage.trim(),
    goal: draft.goal.trim(),
    rules: rulesFromDraft(draft.rulesText, latest.rules),
    globalStats: statsFromDraft(draft.stats),
    updatedAt: Date.now(),
  }
}
