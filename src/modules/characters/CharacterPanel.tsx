import { EmptyState } from '@/components/EmptyState'

export function CharacterPanel() {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="character-panel-title">
      <div>
        <h2 id="character-panel-title" className="text-sm font-semibold">
          人物与动态面板
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          属性键值不写死。增删改查和正文点名抽屉是 Phase 2。
        </p>
      </div>
      <EmptyState
        title="还没有人物"
        hint="面板字段、物品和技能都可以后加。协议只更新发生变化的键。"
      />
    </section>
  )
}
