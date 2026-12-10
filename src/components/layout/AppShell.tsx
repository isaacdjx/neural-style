import { ImportDialog } from '@/components/ImportDialog'
import { ProtocolHub } from '@/modules/protocol'
import { StoryFlow } from '@/modules/story'
import { useEnsureCurrentWorld } from '@/hooks/useWorldData'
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
          <Sidebar />
        </aside>
        <main className="min-w-0 flex-1 overflow-y-auto">
          <StoryFlow />
        </main>
        <aside className="hidden w-80 shrink-0 flex-col overflow-y-auto border-l lg:flex">
          <ProtocolHub />
        </aside>
      </div>

      <MobileBar />

      {drawer ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/50" aria-label="关闭面板" onClick={closeDrawer} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[80dvh] flex-col overflow-hidden rounded-t-xl border bg-background">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <p className="text-sm font-medium">目录</p>
              <button type="button" className="text-xs text-muted-foreground" onClick={closeDrawer}>
                关闭
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Sidebar />
            </div>
          </div>
        </div>
      ) : null}

      <ImportDialog />
    </div>
  )
}
