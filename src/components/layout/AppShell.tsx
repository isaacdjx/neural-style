import { ArchiveDialog } from '@/components/ArchiveDialog'
import { ImportDialog } from '@/components/ImportDialog'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { useEnsureCurrentWorld } from '@/hooks/useWorldData'
import { SelectedCharacter } from '@/modules/characters'
import { ProtocolHub } from '@/modules/protocol'
import { StoryFlow } from '@/modules/story'
import { useWorkspace } from '@/stores/workspace'

import { MobileBar } from './MobileBar'
import { Sidebar } from './Sidebar'
import { StatusHeader } from './StatusHeader'

export function AppShell() {
  useEnsureCurrentWorld()
  const drawer = useWorkspace((state) => state.drawer)
  const closeDrawer = useWorkspace((state) => state.closeDrawer)
  const notice = useWorkspace((state) => state.notice)

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <StatusHeader />
      {notice ? (
        <p role="status" className="border-b px-4 py-1 text-xs text-muted-foreground">
          {notice}
        </p>
      ) : null}

      <div className="flex min-h-0 flex-1">
        <aside className="hidden min-h-0 w-72 shrink-0 flex-col border-r lg:flex">
          <Sidebar surface="desktop" />
        </aside>
        <main className="min-w-0 flex-1 overflow-y-auto">
          <StoryFlow />
        </main>
        <aside className="hidden min-h-0 w-80 shrink-0 flex-col overflow-y-auto border-l lg:flex">
          <SelectedCharacter />
          <ProtocolHub />
        </aside>
      </div>

      <MobileBar />

      <div className="lg:hidden">
        <Drawer
          open={drawer !== null}
          onOpenChange={(open) => {
            if (!open) closeDrawer()
          }}
        >
          <DrawerContent>
            <div className="flex items-center justify-between px-4 py-3">
              <DrawerTitle>{drawer === 'character' ? '人物面板' : '目录'}</DrawerTitle>
              <button type="button" className="text-xs text-muted-foreground" onClick={closeDrawer}>
                关闭
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {drawer === 'character' ? <SelectedCharacter /> : <Sidebar surface="mobile" />}
            </div>
          </DrawerContent>
        </Drawer>
      </div>

      <ImportDialog />
      <ArchiveDialog />
    </div>
  )
}
