import { useStoryNodes } from '@/hooks/useWorldData'
import { useWorkspace } from '@/stores/workspace'

const STEPS = [
  { title: '建库', text: '写下世界规则、初始人物和核心地图。' },
  { title: '导出', text: '勾选上下文，复制带 instance_forge_v1 的 Prompt。' },
  { title: '生成', text: '粘贴到 Grok、Gemini 或反重力，拿回结构化 JSON。' },
  { title: '导入', text: '粘贴整段回复，确认变更后再写入剧情、面板和地图。' },
]

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }
    return <span key={index}>{part}</span>
  })
}

export function StoryFlow() {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const nodes = useStoryNodes(worldId)

  if (!nodes || nodes.length === 0) {
    return (
      <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-6" aria-labelledby="story-flow-title">
        <div>
          <h2 id="story-flow-title" className="text-lg font-semibold">
            剧情流
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {worldId
              ? '确认导入之后，每一段会变成一张卡片：章节标题、可选场景图、可编辑正文，以及段末的状态变动。现在还没有节点。'
              : '先在左侧创建一个副本。确认导入之后，剧情会按顺序出现在这里。'}
          </p>
        </div>
        <ol className="flex flex-col gap-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3 rounded-lg border bg-card p-4">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium">
                {index + 1}
              </span>
              <div>
                <p className="text-sm font-medium">{step.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    )
  }

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4 sm:p-6" aria-labelledby="story-flow-title">
      <h2 id="story-flow-title" className="text-lg font-semibold">
        剧情流
      </h2>
      {nodes.map((node) => (
        <article key={node.id} className="flex flex-col gap-2 rounded-lg border bg-card p-4">
          <header>
            <h3 className="text-base font-medium">{node.chapterTitle || '未命名段落'}</h3>
            {node.stage ? <p className="text-xs text-muted-foreground">{node.stage}</p> : null}
          </header>
          <div className="flex flex-col gap-2 text-sm leading-relaxed">
            {node.content.split(/\n{2,}/).map((paragraph, index) => (
              <p key={index} className="whitespace-pre-wrap">
                {renderInline(paragraph)}
              </p>
            ))}
          </div>
          {node.changeSummary.length > 0 ? (
            <ul className="border-t pt-2 text-xs text-muted-foreground">
              {node.changeSummary.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
        </article>
      ))}
    </section>
  )
}
