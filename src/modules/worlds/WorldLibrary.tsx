import { EmptyState } from '@/components/EmptyState'
import { db } from '@/lib/db'

export function WorldLibrary() {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="world-library-title">
      <div>
        <h2 id="world-library-title" className="text-sm font-semibold">
          世界 / 副本库
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          本地库 {db.name}。创建「世界一」、切换副本是 Phase 1。
        </p>
      </div>
      <EmptyState
        title="还没有副本"
        hint="这里会列出副本名称、规则和全局状态。规则可以标记为已触发或已破解。"
      />
    </section>
  )
}
