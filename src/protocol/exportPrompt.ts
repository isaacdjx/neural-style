export interface ExportPromptInput {
  /** 当前副本规则、选中人物面板、选中地图、最近两段剧情摘要。 */
  worldState: string
  /** 底部输入框里的补充文本或行动意图。 */
  instruction: string
}

const TEMPLATE = `你是一个副本流互动小说的数据引擎。请根据我提供的【当前世界状态】和【本次推进指令】，生成下一段剧情及对应的状态更新。

### 当前世界状态
{{自动注入：当前副本规则 + 选中的人物最新面板 + 选中的地图设定 + 最近 2 段剧情摘要}}

### 本次推进指令
{{自动注入：用户在底部输入框写的补充文本或行动意图}}

### 输出要求（严格遵守）
1. 必须仅输出一个合法的 JSON 代码块（用 \`\`\`json 包裹），不要在 JSON 内写注释。
2. 遵循 instance_forge_v1 协议：仅在 \`characters_upsert\` 和 \`world_update\` 中填写**新增或发生变化**的字段。
3. \`story_append.content\` 为本次生成的完整剧情正文，文风保持沉浸感，字数在 800-1500 字左右。
4. 如出现新场景或新角色，必须在对应字段中补充英文的 \`image_prompt\` 方便我后续生图。
5. \`world_update.id\`、\`characters_upsert\` 的 id、\`maps_upsert\` 的 id，以及 \`story_append\` 的 \`location_id\` 和 \`present_character_ids\`，必须沿用【当前世界状态】里给出的 id。不要给已有的副本、人物或地点新编 id。
6. 大世界规则的新增放在根字段 \`book_rules_add\`。\`world_update.rules_add\` 只属于当前小世界。人物的 \`panel_patch\` 和 \`items_add\` 也只更新当前小世界里的状态。
`

/**
 * 把规格里的导出模板填上上下文。
 * 收集上下文、复制到剪贴板是 Phase 1 的界面工作，不在这里。
 */
export function buildExportPrompt(input: ExportPromptInput): string {
  return TEMPLATE.replace(
    '{{自动注入：当前副本规则 + 选中的人物最新面板 + 选中的地图设定 + 最近 2 段剧情摘要}}',
    input.worldState,
  ).replace(
    '{{自动注入：用户在底部输入框写的补充文本或行动意图}}',
    input.instruction,
  )
}
