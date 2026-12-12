import { ArchiveDialog } from '@/components/ArchiveDialog'
import { ImportDialog } from '@/components/ImportDialog'
import { LibraryDirectoryDialog } from '@/components/LibraryDirectoryDialog'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { useDefaultExportCharacters, usePrepareLibrary } from '@/hooks/useWorldData'
import { BookDetail, BookShelf } from '@/modules/books'
import { SelectedCharacter } from '@/modules/characters'
import { ProtocolHub } from '@/modules/protocol'
import { StoryFlow } from '@/modules/story'
import { useLibrarySource } from '@/stores/librarySource'
import { useWorkspace } from '@/stores/workspace'

import { MobileBar } from './MobileBar'
import { Sidebar } from './Sidebar'
import { StatusHeader } from './StatusHeader'

export function AppShell() {
  const library = usePrepareLibrary()
  useDefaultExportCharacters()
  const drawer = useWorkspace((state) => state.drawer)
  const closeDrawer = useWorkspace((state) => state.closeDrawer)
  const notice = useWorkspace((state) => state.notice)
  const currentWorldId = useWorkspace((state) => state.currentWorldId)
  const currentBookId = useWorkspace((state) => state.currentBookId)
  const directoryMode = useLibrarySource((state) => state.mode)
  const directoryName = useLibrarySource((state) => state.folderName)
  const needsDirectoryPermission = useLibrarySource((state) => state.needsPermission)
  const setDirectoryOpen = useLibrarySource((state) => state.setDialogOpen)

  if (library.state === 'loading') {
    return (
      <div className="flex h-dvh items-center justify-center bg-background text-sm text-muted-foreground">
        正在打开本地库
      </div>
    )
  }

  if (library.state === 'error') {
    return (
      <div className="flex h-dvh items-center justify-center bg-background px-6 text-sm text-destructive">
        {library.message}
      </div>
    )
  }

  const insideWorld = currentWorldId !== null

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <StatusHeader />
      {directoryMode === 'folder' ? (
        <p className="border-b px-4 py-1.5 text-xs text-muted-foreground">
          正在使用文件夹「{directoryName}」。浏览器里原来的库还在。
        </p>
      ) : null}
      {needsDirectoryPermission ? (
        <p className="flex items-center gap-3 border-b px-4 py-1.5 text-xs">
          <span>上次的数据目录需要重新授权。</span>
          <button type="button" className="text-primary" onClick={() => setDirectoryOpen(true)}>
            去授权
          </button>
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="border-b px-4 py-1 text-xs text-muted-foreground">
          {notice}
        </p>
      ) : null}

      {insideWorld ? (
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
      ) : (
        <main className="min-h-0 flex-1 overflow-y-auto">{currentBookId ? <BookDetail /> : <BookShelf />}</main>
      )}

      {insideWorld ? <MobileBar /> : null}

      {insideWorld ? (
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
      ) : null}

      <ImportDialog />
      <ArchiveDialog />
      <LibraryDirectoryDialog />
    </div>
  )
}
