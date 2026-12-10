import { ClipboardCopy, ClipboardPaste, Library } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useWorkspace } from '@/stores/workspace'

export function MobileBar() {
  const openDrawer = useWorkspace((state) => state.openDrawer)

  return (
    <footer className="flex items-center gap-2 border-t bg-background px-3 py-2 lg:hidden">
      <Button
        variant="outline"
        size="icon"
        aria-label="打开目录"
        onClick={() => openDrawer('worlds')}
      >
        <Library />
      </Button>
      <input
        disabled
        aria-label="本次推进指令"
        placeholder="下一步行动或手写旁白"
        className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-70"
      />
      <Button variant="outline" size="icon" disabled aria-label="导出 Prompt">
        <ClipboardCopy />
      </Button>
      <Button variant="outline" size="icon" disabled aria-label="粘贴导入">
        <ClipboardPaste />
      </Button>
    </footer>
  )
}
