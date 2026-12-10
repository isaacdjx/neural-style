import { usePlaces } from '@/hooks/useWorldData'
import { useWorkspace } from '@/stores/workspace'

export function MapPanel() {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const places = usePlaces(worldId)

  return (
    <section className="flex flex-col gap-3" aria-labelledby="map-panel-title">
      <h2 id="map-panel-title" className="text-sm font-semibold">
        地图与设定图
      </h2>
      {(places ?? []).length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          还没有地点。导入协议后，地点会列在这里。
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {(places ?? []).map((place) => (
            <li key={place.id} className="rounded-lg border border-dashed p-3">
              <p className="text-sm font-medium">{place.name}</p>
              {place.description ? (
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{place.description}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
