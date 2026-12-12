import { useState } from 'react'
import { ClipboardCopy, ClipboardPaste } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { beginImport, exportBookSettingPrompt, exportWorldSettingPrompt } from '@/protocol/actions'
import { bookSnapshotId, undoLatest } from '@/protocol/snapshot'
import { useWorkspace } from '@/stores/workspace'

export function SettingExchange({ scope }: { scope: 'book' | 'world' }) {
  const [note, setNote] = useState('')
  const bookId = useWorkspace((state) => state.currentBookId)
  const worldId = useWorkspace((state) => state.currentWorldId)
  const copyFallback = useWorkspace((state) => state.copyFallback)
  const setNotice = useWorkspace((state) => state.setNotice)
  const undoId = scope === 'book' ? (bookId ? bookSnapshotId(bookId) : null) : worldId

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        这次想补充的
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          placeholder="例如：补一条规则，并加一个人物。不要改原文。"
          className="resize-y rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => void (scope === 'book' ? exportBookSettingPrompt(note) : exportWorldSettingPrompt(note))}
        >
          <ClipboardCopy />
          导出设定 Prompt
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => void beginImport()}>
          <ClipboardPaste />
          粘贴导入
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!undoId}
          onClick={() => {
            if (!undoId) return
            void undoLatest(undoId)
              .then(() => setNotice('已撤销上次导入'))
              .catch((caught: unknown) => setNotice(caught instanceof Error ? caught.message : '撤销失败'))
          }}
        >
          撤销上次导入
        </Button>
      </div>
      {copyFallback ? (
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          手动复制
          <textarea readOnly value={copyFallback} rows={8} className="rounded-md border bg-background p-2 text-xs" />
        </label>
      ) : null}
    </div>
  )
}
