import { ProtocolHub } from '@/modules/protocol'
import { StoryFlow } from '@/modules/story'
import { useWorkspace } from '@/stores/workspace'

import { MobileBar } from './MobileBar'
import { Sidebar } from './Sidebar'

export function AppShell() {
  const drawer = useWorkspace((state) => state.drawer)
  const closeDrawer = useWorkspace((state) => state.closeDrawer)

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="text-sm font-semibold tracking-wide">副本工坊</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">InstanceForge</span>
        </div>
        <div className="min-w-0 text-right">
          <p className="truncate text-xs font-medium">尚未创建副本</p>
          <p className="truncate text-[11px] text-muted-foreground">阶段待定 · 目标待定</p>
        </div>
      </header>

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
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="关闭面板"
            onClick={closeDrawer}
          />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[80dvh] flex-col overflow-hidden rounded-t-xl border bg-background">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <p className="text-sm font-medium">
                {drawer === 'protocol' ? '协议中枢' : '目录'}
              </p>
              <button
                type="button"
                className="text-xs text-muted-foreground"
                onClick={closeDrawer}
              >
                关闭
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {drawer === 'protocol' ? <ProtocolHub /> : <Sidebar />}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
