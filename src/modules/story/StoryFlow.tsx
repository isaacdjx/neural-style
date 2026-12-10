const STEPS = [
  { title: '建库', text: '写下世界规则、初始人物和核心地图。' },
  { title: '导出', text: '勾选上下文，复制带 instance_forge_v1 的 Prompt。' },
  { title: '生成', text: '粘贴到 Grok、Gemini 或反重力，拿回结构化 JSON。' },
  { title: '导入', text: '粘贴整段回复，确认变更后再写入剧情、面板和地图。' },
]

export function StoryFlow() {
  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 sm:p-6" aria-labelledby="story-flow-title">
      <div>
        <h2 id="story-flow-title" className="text-lg font-semibold">
          剧情流
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          确认导入之后，每一段会变成一张卡片：章节标题、可选场景图、可编辑正文，以及段末的状态变动。现在还没有节点。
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
