import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { AreaField, TextField } from '@/components/TextField'
import { db, type World } from '@/lib/db'
import { createId } from '@/lib/ids'
import { parseStat } from '@/lib/values'
import { useWorlds } from '@/hooks/useWorldData'
import { useWorkspace } from '@/stores/workspace'

interface StatRow {
  key: string
  value: string
}

export function WorldLibrary() {
  const worlds = useWorlds()
  const currentWorldId = useWorkspace((state) => state.currentWorldId)
  const setCurrentWorldId = useWorkspace((state) => state.setCurrentWorldId)
  const [name, setName] = useState('')
  const [summary, setSummary] = useState('')
  const [stage, setStage] = useState('')
  const [goal, setGoal] = useState('')
  const [rulesText, setRulesText] = useState('')
  const [stats, setStats] = useState<StatRow[]>([{ key: '', value: '' }])
  const [error, setError] = useState<string | null>(null)

  async function createWorld() {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('请填写副本名称')
      return
    }
    const rules = rulesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text) => ({ id: createId('rule'), text, status: 'open' as const }))
    const globalStats: Record<string, string | number> = {}
    for (const row of stats) {
      const key = row.key.trim()
      if (!key) continue
      globalStats[key] = parseStat(row.value)
    }
    const world: World = {
      id: createId('world'),
      name: trimmed,
      summary: summary.trim(),
      stage: stage.trim(),
      goal: goal.trim(),
      rules,
      globalStats,
      updatedAt: Date.now(),
    }
    await db.worlds.put(world)
    setCurrentWorldId(world.id)
    setName('')
    setSummary('')
    setStage('')
    setGoal('')
    setRulesText('')
    setStats([{ key: '', value: '' }])
    setError(null)
  }

  return (
    <section className="flex flex-col gap-4" aria-labelledby="world-library-title">
      <h2 id="world-library-title" className="text-sm font-semibold">
        世界 / 副本库
      </h2>

      <ul className="flex flex-col gap-1">
        {(worlds ?? []).map((world) => {
          const active = world.id === currentWorldId
          return (
            <li key={world.id}>
              <button
                type="button"
                onClick={() => setCurrentWorldId(world.id)}
                className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${
                  active ? 'bg-secondary text-secondary-foreground' : 'hover:bg-accent'
                }`}
                aria-current={active ? 'true' : undefined}
              >
                {world.name}
              </button>
            </li>
          )
        })}
        {worlds && worlds.length === 0 ? (
          <li className="text-xs text-muted-foreground">还没有副本。</li>
        ) : null}
      </ul>

      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void createWorld()
        }}
      >
        <p className="text-xs font-medium">新建副本</p>
        <TextField label="名称" value={name} onChange={(event) => setName(event.target.value)} />
        <AreaField label="简介" rows={2} value={summary} onChange={(event) => setSummary(event.target.value)} />
        <TextField label="阶段" value={stage} onChange={(event) => setStage(event.target.value)} />
        <TextField label="通关目标" value={goal} onChange={(event) => setGoal(event.target.value)} />
        <AreaField
          label="规则（一行一条）"
          rows={3}
          value={rulesText}
          onChange={(event) => setRulesText(event.target.value)}
        />
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">全局状态</span>
          {stats.map((row, index) => (
            <div key={index} className="flex gap-1">
              <input
                aria-label={`状态名 ${index + 1}`}
                value={row.key}
                onChange={(event) =>
                  setStats((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, key: event.target.value } : item,
                    ),
                  )
                }
                className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                placeholder="键"
              />
              <input
                aria-label={`状态值 ${index + 1}`}
                value={row.value}
                onChange={(event) =>
                  setStats((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, value: event.target.value } : item,
                    ),
                  )
                }
                className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                placeholder="值"
              />
            </div>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setStats((current) => [...current, { key: '', value: '' }])}
          >
            添加状态
          </Button>
        </div>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
        <Button type="submit">创建副本</Button>
      </form>
    </section>
  )
}
