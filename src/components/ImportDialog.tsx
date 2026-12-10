import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { db } from '@/lib/db'
import { applyProtocol } from '@/protocol/merge'
import { parseProtocolText } from '@/protocol/importParser'
import { summarizePayload } from '@/protocol/summary'
import { useImportFlow } from '@/stores/importFlow'
import { useWorkspace } from '@/stores/workspace'

export function ImportDialog() {
  const open = useImportFlow((state) => state.open)
  const draft = useImportFlow((state) => state.draft)
  const error = useImportFlow((state) => state.error)
  const pending = useImportFlow((state) => state.pending)
  const setDraft = useImportFlow((state) => state.setDraft)
  const setError = useImportFlow((state) => state.setError)
  const openConfirm = useImportFlow((state) => state.openConfirm)
  const close = useImportFlow((state) => state.close)
  const currentWorldId = useWorkspace((state) => state.currentWorldId)
  const setCurrentWorldId = useWorkspace((state) => state.setCurrentWorldId)
  const setNotice = useWorkspace((state) => state.setNotice)
  const [saving, setSaving] = useState(false)

  function review(raw: string) {
    const parsed = parseProtocolText(raw)
    if (!parsed.ok) {
      setError(parsed.error)
      return
    }
    openConfirm(parsed.data)
  }

  async function confirm() {
    if (!pending || saving) return
    setSaving(true)
    try {
      const worldId = await applyProtocol(pending, currentWorldId)
      setCurrentWorldId(worldId)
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
          {pending ? '取消不会改动本地库。' : '剪贴板读不到内容时，把模型回复贴在这里。'}
        </DialogDescription>

        {pending ? (
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {summarizePayload(pending).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : (
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={8}
            className="mt-3 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="粘贴包含 ```json 的整段回复"
          />
        )}

        {error ? (
          <pre className="mt-3 whitespace-pre-wrap text-xs text-destructive">{error}</pre>
        ) : null}

        <p className="mt-3 text-xs text-muted-foreground">本地库 {db.name}</p>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={close} disabled={saving}>
            取消
          </Button>
          {pending ? (
            <Button onClick={() => void confirm()} disabled={saving}>
              {saving ? '写入中' : '确认写入'}
            </Button>
          ) : (
            <Button onClick={() => review(draft)}>解析</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
