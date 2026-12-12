import { useState } from 'react'

interface Block {
  heading: boolean
  text: string
}

function blocksOf(text: string): Block[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const oneLine = !part.includes('\n')
      const heading = oneLine && part.length <= 24 && !/[。！？!?；;，,]$/.test(part)
      return { heading, text: part }
    })
}

/** 长文先露出开头，点开后按段落读完全文。不改原文。 */
export function ReadingText({
  text,
  empty,
  compact = false,
  expandLabel = '展开全文',
}: {
  text: string
  empty?: string
  compact?: boolean
  expandLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const blocks = blocksOf(text)
  if (blocks.length === 0) {
    return empty ? <p className="text-sm leading-7 text-muted-foreground">{empty}</p> : null
  }
  const total = blocks.reduce((sum, block) => sum + block.text.length, 0)
  const short = blocks.length <= 2 && total <= 160
  const preview: Block[] = []
  if (!short) {
    let bodies = 0
    for (const block of blocks) {
      preview.push(block)
      if (!block.heading) bodies += 1
      if (bodies >= 1) break
    }
  }
  const shown = open || short ? blocks : preview
  const body = compact ? 'text-xs leading-6' : 'text-sm leading-7'

  return (
    <div className="max-w-prose">
      {shown.map((block, index) => {
        const clipped = !open && !short && block.text.length > 180 ? `${block.text.slice(0, 180).replace(/\s+\S*$/, '')}……` : block.text
        return block.heading ? (
          <p key={index} className={`font-medium text-foreground ${index === 0 ? '' : 'mt-4'} ${compact ? 'text-xs' : 'text-sm'}`}>
            {block.text}
          </p>
        ) : (
          <p key={index} className={`whitespace-pre-wrap text-foreground/90 ${body} ${index === 0 ? '' : 'mt-2'}`}>
            {clipped}
          </p>
        )
      })}
      {short ? null : (
        <button type="button" className="mt-2 text-xs text-primary" onClick={() => setOpen((current) => !current)} aria-expanded={open}>
          {open ? '收起' : expandLabel}
        </button>
      )}
    </div>
  )
}
