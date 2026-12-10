import { ClipboardCopy, ClipboardPaste } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { PROTOCOL_ID } from '@/protocol/schema'

export function ProtocolHub() {
  return (
    <section className="flex h-full flex-col gap-4 p-4" aria-labelledby="protocol-hub-title">
      <div>
        <h2 id="protocol-hub-title" className="text-sm font-semibold">
          协议中枢
        </h2>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{PROTOCOL_ID}</p>
      </div>
      <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        本次推进指令
        <textarea
          disabled
          rows={4}
          placeholder="Phase 1 会把这里的文字写进导出 Prompt"
          className="resize-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-70"
        />
      </label>
      <div className="flex flex-col gap-2">
        <Button disabled>
          <ClipboardCopy />
          导出 Prompt
        </Button>
        <Button variant="outline" disabled>
          <ClipboardPaste />
          粘贴导入
        </Button>
        <p className="text-xs leading-relaxed text-muted-foreground">
          复制 Prompt、容错解析和确认入库在 Phase 1。导入前的字段对比和撤销在 Phase 3。
        </p>
      </div>
    </section>
  )
}
