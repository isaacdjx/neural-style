import { BookOpen, Map as MapIcon, Users } from 'lucide-react'

import { cn } from '@/lib/utils'
import { CharacterPanel } from '@/modules/characters'
import { MapPanel } from '@/modules/maps'
import { WorldLibrary } from '@/modules/worlds'
import { useWorkspace, type LibraryPanel } from '@/stores/workspace'

const TABS: { id: LibraryPanel; label: string; icon: typeof BookOpen }[] = [
  { id: 'worlds', label: '世界', icon: BookOpen },
  { id: 'maps', label: '地图', icon: MapIcon },
  { id: 'characters', label: '人物', icon: Users },
]

export function Sidebar() {
  const panel = useWorkspace((state) => state.libraryPanel)
  const setLibraryPanel = useWorkspace((state) => state.setLibraryPanel)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav className="flex gap-1 border-b p-2" aria-label="目录">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const active = panel === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setLibraryPanel(tab.id)}
              className={cn(
                'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs',
                active
                  ? 'bg-secondary text-secondary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              <Icon className="size-3.5" />
              {tab.label}
            </button>
          )
        })}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {panel === 'worlds' ? <WorldLibrary /> : null}
        {panel === 'maps' ? <MapPanel /> : null}
        {panel === 'characters' ? <CharacterPanel /> : null}
      </div>
    </div>
  )
}
