import { Button } from '@/components/ui/button'
import { AreaField, TextField } from '@/components/TextField'

import { type WorldDraft } from './worldDraft'

export function WorldMetaFields({
  draft,
  onChange,
  idPrefix,
}: {
  draft: WorldDraft
  onChange: (draft: WorldDraft) => void
  idPrefix: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <TextField
        label="名称"
        value={draft.name}
        onChange={(event) => onChange({ ...draft, name: event.target.value })}
      />
      <AreaField
        label="元设定"
        rows={16}
        value={draft.summary}
        placeholder="按年代或章节写完整设定：机构、家族、器物、人物和剧情转折。可以很长。原来的简介会留在这里。"
        onChange={(event) => onChange({ ...draft, summary: event.target.value })}
      />
      <TextField
        label="阶段"
        value={draft.stage}
        onChange={(event) => onChange({ ...draft, stage: event.target.value })}
      />
      <TextField
        label="通关目标"
        value={draft.goal}
        onChange={(event) => onChange({ ...draft, goal: event.target.value })}
      />
      <AreaField
        label="规则（一行一条）"
        rows={Math.max(6, draft.rulesText.split('\n').length)}
        value={draft.rulesText}
        onChange={(event) => onChange({ ...draft, rulesText: event.target.value })}
      />
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">全局状态</span>
        {draft.stats.map((row, index) => (
          <div key={`${idPrefix}-${index}`} className="flex gap-1">
            <input
              aria-label={`${idPrefix} 状态名 ${index + 1}`}
              value={row.key}
              onChange={(event) =>
                onChange({
                  ...draft,
                  stats: draft.stats.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, key: event.target.value } : item,
                  ),
                })
              }
              className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
              placeholder="键"
            />
            <input
              aria-label={`${idPrefix} 状态值 ${index + 1}`}
              value={row.value}
              onChange={(event) =>
                onChange({
                  ...draft,
                  stats: draft.stats.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, value: event.target.value } : item,
                  ),
                })
              }
              className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
              placeholder="值"
            />
          </div>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange({ ...draft, stats: [...draft.stats, { key: '', value: '' }] })}
        >
          添加状态
        </Button>
      </div>
    </div>
  )
}
