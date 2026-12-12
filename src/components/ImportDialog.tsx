import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { db } from '@/lib/db'
import { stageParsedImport } from '@/protocol/actions'
import { commitImport } from '@/protocol/snapshot'
import { summarizePayload } from '@/protocol/summary'
import { useImportFlow } from '@/stores/importFlow'
import { useWorkspace } from '@/stores/workspace'

export function ImportDialog() {
  const open = useImportFlow((state) => state.open)
  const draft = useImportFlow((state) => state.draft)
  const error = useImportFlow((state) => state.error)
  const pending = useImportFlow((state) => state.pending)
  const entries = useImportFlow((state) => state.entries)
  const setDraft = useImportFlow((state) => state.setDraft)
  const close = useImportFlow((state) => state.close)
  const setError = useImportFlow((state) => state.setError)
  const currentWorldId = useWorkspace((state) => state.currentWorldId)
  const enterWorld = useWorkspace((state) => state.enterWorld)
  const setNotice = useWorkspace((state) => state.setNotice)
  const [saving, setSaving] = useState(false)

  async function confirm() {
    if (!pending || saving) return
    setSaving(true)
    try {
      const worldId = await commitImport(pending, currentWorldId, useWorkspace.getState().currentBookId)
      if (worldId) {
        const world = await db.worlds.get(worldId)
        if (world?.bookId) enterWorld(world.id, world.bookId)
      }
      setNotice('已写入本地库')
      close()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '写入失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) close()
      }}
    >
      <DialogContent aria-describedby="import-summary">
        <DialogTitle>{pending ? '确认写入' : '粘贴导入'}</DialogTitle>
        <DialogDescription id="import-summary">
          {pending ? '绿色是新增，黄色是修改。取消不会改动本地库。' : '剪贴板读不到内容时，把模型回复贴在这里。'}
        </DialogDescription>

        {pending ? (
          <>
            <ul className="mt-3 flex flex-col gap-1 text-xs text-muted-foreground">
              {summarizePayload(pending).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {entries.length === 0 ? (
              <p className="mt-3 text-sm">没有需要写入的变更。</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-1">
                {entries.map((entry) => (
                  <li
                    key={`${entry.kind}-${entry.label}-${entry.after}`}
                    className={
                      entry.kind === 'add'
                        ? 'rounded-md bg-green-500/15 px-2 py-1 text-sm text-green-300'
                        : entry.kind === 'note'
                          ? 'rounded-md bg-secondary px-2 py-1 text-sm text-muted-foreground'
                          : 'rounded-md bg-yellow-500/15 px-2 py-1 text-sm text-yellow-200'
                    }
                  >
                    {entry.label}
                    {entry.before !== undefined ? `：${entry.before} → ${entry.after}` : `：${entry.after}`}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={8}
            className="mt-3 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="粘贴包含 ```json 的整段回复"
          />
        )}

        {error ? <pre className="mt-3 whitespace-pre-wrap text-xs text-destructive">{error}</pre> : null}

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={close} disabled={saving}>
            取消
          </Button>
          {pending ? (
            <Button onClick={() => void confirm()} disabled={saving || entries.length === 0}>
              {saving ? '写入中' : '确认写入'}
            </Button>
          ) : (
            <Button onClick={() => void stageParsedImport(draft)}>解析</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
