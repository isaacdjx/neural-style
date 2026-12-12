import { ChevronRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { db } from '@/lib/db'
import { useCurrentBook, useCurrentWorld } from '@/hooks/useWorldData'
import { useLibrarySource } from '@/stores/librarySource'
import { useWorkspace } from '@/stores/workspace'

const STATUS_LABEL = {
  open: '未触发',
  triggered: '已触发',
  solved: '已破解',
} as const

function CrumbSep() {
  return <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden />
}

export function StatusHeader() {
  const currentWorldId = useWorkspace((state) => state.currentWorldId)
  const currentBookId = useWorkspace((state) => state.currentBookId)
  const world = useCurrentWorld()
  const book = useCurrentBook()
  const expanded = useWorkspace((state) => state.headerExpanded)
  const toggleHeader = useWorkspace((state) => state.toggleHeader)
  const showBooks = useWorkspace((state) => state.showBooks)
  const leaveWorld = useWorkspace((state) => state.leaveWorld)
  const onShelf = !currentBookId && !currentWorldId
  const setDirectoryOpen = useLibrarySource((state) => state.setDialogOpen)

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
    <header className="shrink-0 border-b bg-background/90 backdrop-blur">
      <div className="flex h-14 w-full items-center gap-3 px-3 sm:px-4">
        <nav aria-label="当前位置" className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto text-sm">
          <button type="button" onClick={showBooks} className="shrink-0 font-semibold tracking-wide">
            副本工坊
          </button>
          <span className="hidden text-xs text-muted-foreground sm:inline">InstanceForge</span>
          <CrumbSep />
          {onShelf ? (
            <span className="truncate">书籍</span>
          ) : (
            <button type="button" onClick={showBooks} className="shrink-0 text-muted-foreground hover:text-foreground">
              书籍
            </button>
          )}
          {book ? (
            <>
              <CrumbSep />
              {currentWorldId ? (
                <button type="button" onClick={leaveWorld} className="shrink-0 text-muted-foreground hover:text-foreground">
                  {book.name}
                </button>
              ) : (
                <span className="truncate font-medium">{book.name}</span>
              )}
            </>
          ) : null}
          {currentWorldId ? (
            <>
              <CrumbSep />
              <span className="shrink-0 font-medium">{world?.name ?? '这个世界'}</span>
            </>
          ) : null}
        </nav>
        <Button size="sm" variant="outline" onClick={() => setDirectoryOpen(true)}>
          数据
        </Button>
        {currentWorldId ? (
          <button type="button" className="max-w-28 shrink-0 text-right sm:max-w-[40%]" onClick={toggleHeader} aria-expanded={expanded}>
            <p className="truncate text-xs font-medium">{world?.stage || '阶段待定'}</p>
            <p className="truncate text-[11px] text-muted-foreground">{world?.goal || '目标待定'}</p>
          </button>
        ) : null}
      </div>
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
                  <li key={rule.id} className="flex items-start justify-between gap-3 text-xs leading-relaxed">
                    <span className="min-w-0 flex-1 whitespace-pre-wrap">{rule.text}</span>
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
