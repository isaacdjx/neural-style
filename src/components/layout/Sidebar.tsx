import { BookOpen, ClipboardCopy, Map as MapIcon, ScrollText, Users } from 'lucide-react'

import { cn } from '@/lib/utils'
import { CharacterPanel } from '@/modules/characters'
import { ClueList, MapPanel } from '@/modules/maps'
import { ProtocolHub } from '@/modules/protocol'
import { WorldSettings } from '@/modules/worlds'
import { useWorkspace, type LibraryPanel, type MobileSection } from '@/stores/workspace'

const DESKTOP_TABS: { id: LibraryPanel; label: string; icon: typeof BookOpen }[] = [
  { id: 'settings', label: '设定', icon: BookOpen },
  { id: 'maps', label: '地图', icon: MapIcon },
  { id: 'characters', label: '人物', icon: Users },
]

const MOBILE_TABS: { id: MobileSection; label: string; icon: typeof BookOpen }[] = [
  { id: 'protocol', label: '协议', icon: ClipboardCopy },
  { id: 'settings', label: '设定', icon: BookOpen },
  { id: 'characters', label: '人物', icon: Users },
  { id: 'maps', label: '地图', icon: MapIcon },
  { id: 'clues', label: '线索', icon: ScrollText },
]

export function Sidebar({ surface }: { surface: 'desktop' | 'mobile' }) {
  const libraryPanel = useWorkspace((state) => state.libraryPanel)
  const setLibraryPanel = useWorkspace((state) => state.setLibraryPanel)
  const mobileSection = useWorkspace((state) => state.mobileSection)
  const setMobileSection = useWorkspace((state) => state.setMobileSection)
  const tabs = surface === 'desktop' ? DESKTOP_TABS : MOBILE_TABS
  const active = surface === 'desktop' ? libraryPanel : mobileSection

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav
        className="flex gap-1 overflow-x-auto border-b p-2"
        aria-label={surface === 'desktop' ? '目录' : '手机目录'}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon
          const selected = active === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={selected ? 'page' : undefined}
              onClick={() => {
                if (surface === 'desktop') setLibraryPanel(tab.id as LibraryPanel)
                else setMobileSection(tab.id as MobileSection)
              }}
              className={cn(
                'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs sm:flex-1',
                selected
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
      <div className="min-h-0 flex-1 overflow-y-auto">
        {surface === 'desktop' && libraryPanel === 'settings' ? <WorldSettings /> : null}
        {surface === 'desktop' && libraryPanel === 'maps' ? <MapPanel /> : null}
        {surface === 'desktop' && libraryPanel === 'characters' ? <CharacterPanel showEditor={false} /> : null}
        {surface === 'mobile' && mobileSection === 'protocol' ? <ProtocolHub /> : null}
        {surface === 'mobile' && mobileSection === 'settings' ? <WorldSettings /> : null}
        {surface === 'mobile' && mobileSection === 'characters' ? <CharacterPanel showEditor /> : null}
        {surface === 'mobile' && mobileSection === 'maps' ? <MapPanel /> : null}
        {surface === 'mobile' && mobileSection === 'clues' ? <ClueList /> : null}
      </div>
    </div>
  )
}
