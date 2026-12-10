import { db } from '@/lib/db'
import { useCurrentWorld } from '@/hooks/useWorldData'
import { useWorkspace } from '@/stores/workspace'

const STATUS_LABEL = {
  open: '未触发',
  triggered: '已触发',
  solved: '已破解',
} as const

export function StatusHeader() {
  const world = useCurrentWorld()
  const expanded = useWorkspace((state) => state.headerExpanded)
  const toggleHeader = useWorkspace((state) => state.toggleHeader)

  async function cycleRule(ruleId: string) {
    if (!world) return
    const order = ['open', 'triggered', 'solved'] as const
    const rules = world.rules.map((rule) => {
      if (rule.id !== ruleId) return rule
      const next = order[(order.indexOf(rule.status) + 1) % order.length] ?? 'open'
      return { ...rule, status: next }
    })
    await db.worlds.put({ ...world, rules, updatedAt: Date.now() })
  }

  return (
    <header className="shrink-0 border-b">
      <button
        type="button"
        className="flex h-14 w-full items-center justify-between gap-3 px-4 text-left"
        onClick={toggleHeader}
        aria-expanded={expanded}
      >
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="text-sm font-semibold tracking-wide">副本工坊</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">InstanceForge</span>
        </div>
        <div className="min-w-0 text-right">
          <p className="truncate text-xs font-medium">{world ? world.name : '尚未创建副本'}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {world ? `${world.stage || '阶段待定'} · ${world.goal || '目标待定'}` : '阶段待定 · 目标待定'}
          </p>
        </div>
      </button>
      {expanded && world ? (
        <div className="flex flex-col gap-3 border-t px-4 py-3 text-sm">
          {world.summary ? <p className="text-muted-foreground">{world.summary}</p> : null}
          <div>
            <p className="text-xs font-medium">规则</p>
            {world.rules.length === 0 ? (
              <p className="text-xs text-muted-foreground">没有规则</p>
            ) : (
              <ul className="mt-1 flex flex-col gap-1">
                {world.rules.map((rule) => (
                  <li key={rule.id} className="flex items-start justify-between gap-2 text-xs">
                    <span>{rule.text}</span>
                    <button type="button" className="shrink-0 text-muted-foreground" onClick={() => void cycleRule(rule.id)}>
                      {STATUS_LABEL[rule.status]}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="text-xs font-medium">全局状态</p>
            {Object.keys(world.globalStats).length === 0 ? (
              <p className="text-xs text-muted-foreground">没有全局状态</p>
            ) : (
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-xs">
                {Object.entries(world.globalStats).map(([key, value]) => (
                  <div key={key} className="contents">
                    <dt className="text-muted-foreground">{key}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      ) : null}
    </header>
  )
}
