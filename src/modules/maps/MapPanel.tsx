import { EmptyState } from '@/components/EmptyState'

export function MapPanel() {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="map-panel-title">
      <div>
        <h2 id="map-panel-title" className="text-sm font-semibold">
          地图与设定图
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          地点、生图 Prompt 和压缩后的图片绑定是 Phase 2。
        </p>
      </div>
      <EmptyState
        title="还没有地点"
        hint="导入或手建地点后，可以复制英文生图 Prompt，或从相册绑定一张设定图。"
      />
    </section>
  )
}
