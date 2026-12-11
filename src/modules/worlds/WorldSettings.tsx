import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { db, type World } from '@/lib/db'
import { useCurrentWorld } from '@/hooks/useWorldData'

import { WorldMetaFields } from './WorldMetaFields'
import { applyDraft, draftFromWorld, type WorldDraft } from './worldDraft'

function SettingsForm({ world }: { world: World }) {
  const [draft, setDraft] = useState<WorldDraft>(() => draftFromWorld(world))
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (!draft.name.trim()) {
      setError('请填写名称')
      setMessage(null)
      return
    }
    const latest = (await db.worlds.get(world.id)) ?? world
    await db.worlds.put(applyDraft(latest, draft))
    setError(null)
    setMessage('已保存')
  }

  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <div>
        <h2 className="text-sm font-semibold">小世界元设定</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          规则有没有触发，展开顶栏后点状态即可切换。这里改的是这个世界自己的设定。
        </p>
      </div>
      <WorldMetaFields draft={draft} onChange={setDraft} idPrefix="设定" />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}
      <Button type="submit">保存设定</Button>
    </form>
  )
}

export function WorldSettings() {
  const world = useCurrentWorld()
  if (world === undefined) return null
  if (!world) {
    return <p className="p-4 text-xs text-muted-foreground">先进入一个小世界。</p>
  }
  return <SettingsForm key={world.id} world={world} />
}
