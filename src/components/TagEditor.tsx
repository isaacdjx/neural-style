import { useState } from 'react'

import { Button } from '@/components/ui/button'

export function TagEditor({
  label,
  values,
  onChange,
}: {
  label: string
  values: string[]
  onChange: (values: string[]) => void
}) {
  const [draft, setDraft] = useState('')

  function add() {
    const next = draft.trim()
    if (!next || values.includes(next)) return
    onChange([...values, next])
    setDraft('')
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-1">
        {values.map((value) => (
          <button
            key={value}
            type="button"
            className="rounded-full bg-secondary px-2 py-0.5 text-xs"
            onClick={() => onChange(values.filter((item) => item !== value))}
          >
            {value} ×
          </button>
        ))}
      </div>
      <div className="flex gap-1">
        <input
          value={draft}
          aria-label={`添加${label}`}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              add()
            }
          }}
          className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
        />
        <Button type="button" size="sm" variant="outline" onClick={add}>
          添加
        </Button>
      </div>
    </div>
  )
}
