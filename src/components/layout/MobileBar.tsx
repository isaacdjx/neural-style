import { ClipboardCopy, ClipboardPaste, Library } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { beginImport, exportCurrentPrompt } from '@/protocol/actions'
import { useWorkspace } from '@/stores/workspace'

export function MobileBar() {
  const openDrawer = useWorkspace((state) => state.openDrawer)
  const instruction = useWorkspace((state) => state.instruction)
  const setInstruction = useWorkspace((state) => state.setInstruction)

  return (
    <footer className="flex items-center gap-2 border-t bg-background px-3 py-2 lg:hidden">
      <Button variant="outline" size="icon" aria-label="打开目录" onClick={() => openDrawer('library')}>
        <Library />
      </Button>
      <input
        aria-label="本次推进指令"
        value={instruction}
        onChange={(event) => setInstruction(event.target.value)}
        placeholder="下一步行动或手写旁白"
        className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground"
      />
      <Button variant="outline" size="icon" aria-label="导出 Prompt" onClick={() => void exportCurrentPrompt()}>
        <ClipboardCopy />
      </Button>
      <Button variant="outline" size="icon" aria-label="粘贴导入" onClick={() => void beginImport()}>
        <ClipboardPaste />
      </Button>
    </footer>
  )
}
