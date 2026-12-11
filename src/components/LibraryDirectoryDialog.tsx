import { type ChangeEvent, useRef } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  chooseLibraryDirectory,
  importDirectoryFiles,
  loadChosenDirectory,
  reauthorizeLibraryDirectory,
  switchToBrowserLibrary,
  writeBrowserLibraryToChosen,
} from '@/lib/libraryFolder'
import { useLibrarySource } from '@/stores/librarySource'

async function run(action: () => Promise<void> | void): Promise<void> {
  const source = useLibrarySource.getState()
  source.patch({ busy: true, error: null })
  try {
    await action()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
    source.patch({ error: error instanceof Error ? error.message : '没有完成' })
  } finally {
    useLibrarySource.getState().patch({ busy: false })
  }
}

export function LibraryDirectoryDialog() {
  const open = useLibrarySource((state) => state.dialogOpen)
  const setDialogOpen = useLibrarySource((state) => state.setDialogOpen)
  const mode = useLibrarySource((state) => state.mode)
  const folderName = useLibrarySource((state) => state.folderName)
  const needsPermission = useLibrarySource((state) => state.needsPermission)
  const busy = useLibrarySource((state) => state.busy)
  const error = useLibrarySource((state) => state.error)
  const canPick = useLibrarySource((state) => state.canPick)
  const inputRef = useRef<HTMLInputElement>(null)

  async function onImport(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])]
    event.target.value = ''
    if (files.length === 0) return
    await run(() => importDirectoryFiles(files))
  }

  return (
    <Dialog open={open} onOpenChange={setDialogOpen}>
      <DialogContent>
        <DialogTitle>数据目录</DialogTitle>
        <DialogDescription>
          作品放在你自己的文件夹里，不会上传到 GitHub。没选文件夹时，继续用浏览器里的库。
        </DialogDescription>
        <p className="mt-3 text-sm">
          {mode === 'folder' ? `正在使用文件夹「${folderName ?? '未命名'}」` : '正在使用浏览器库'}
        </p>
        {folderName && mode === 'browser' ? (
          <p className="mt-1 text-xs text-muted-foreground">已选择「{folderName}」，还没有加载。</p>
        ) : null}
        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {canPick ? (
            <>
              <Button variant="outline" disabled={busy} onClick={() => void run(chooseLibraryDirectory)}>
                选择文件夹
              </Button>
              {needsPermission ? (
                <Button disabled={busy} onClick={() => void run(reauthorizeLibraryDirectory)}>
                  重新授权并加载
                </Button>
              ) : null}
              <Button variant="outline" disabled={busy || !folderName} onClick={() => void run(writeBrowserLibraryToChosen)}>
                把浏览器库写入
              </Button>
              <Button disabled={busy || !folderName} onClick={() => void run(loadChosenDirectory)}>
                加载此文件夹
              </Button>
              {mode === 'folder' ? (
                <Button variant="outline" disabled={busy} onClick={() => switchToBrowserLibrary()}>
                  改用浏览器库
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <p className="mr-auto max-w-xs text-left text-xs leading-relaxed text-muted-foreground">
                这个浏览器不能持续写入所选文件夹。可以导入一份文件夹到浏览器库，之后的修改留在浏览器里；要带走数据，用进入小世界后的项目包。
              </p>
              <Button variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
                导入文件夹
              </Button>
              <input
                ref={inputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(event) => void onImport(event)}
                {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
              />
            </>
          )}
          <DialogClose asChild>
            <Button variant="ghost" disabled={busy}>
              关闭
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
