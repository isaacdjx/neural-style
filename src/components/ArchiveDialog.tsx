import { useRef } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { db } from '@/lib/db'
import { applyArchive } from '@/protocol/archive'
import { downloadArchive, stageArchive, useArchiveFlow } from '@/stores/archiveFlow'
import { useWorkspace } from '@/stores/workspace'

export function ArchiveControls() {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" onClick={() => void downloadArchive()}>
        导出项目包
      </Button>
      <Button variant="outline" onClick={() => inputRef.current?.click()}>
        导入项目包
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void stageArchive(file)
        }}
      />
    </div>
  )
}

export function ArchiveDialog() {
  const plan = useArchiveFlow((state) => state.plan)
  const error = useArchiveFlow((state) => state.error)
  const close = useArchiveFlow((state) => state.close)
  const setNotice = useWorkspace((state) => state.setNotice)
  const openBook = useWorkspace((state) => state.openBook)

  async function confirm() {
    if (!plan) return
    await applyArchive(plan)
    const first = plan.data.worlds[0]
    const stored = first ? await db.worlds.get(first.id) : undefined
    const bookId = stored?.bookId || plan.data.books?.[0]?.id
    if (bookId) openBook(bookId)
    setNotice('已导入项目包')
    close()
  }

  return (
    <Dialog open={plan !== null || error !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogTitle>{error ? '无法导入' : '确认导入项目包'}</DialogTitle>
        <DialogDescription>
          {error ? '数据没有写入。' : '确认后按副本 id 覆盖同名副本，其他副本保持不变。'}
        </DialogDescription>
        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
        {plan ? (
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {plan.summary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={close}>
            关闭
          </Button>
          {plan ? <Button onClick={() => void confirm()}>确认导入</Button> : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
