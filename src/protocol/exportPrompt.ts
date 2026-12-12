export interface ExportPromptInput {
  /** 当前世界状态，已经格式化成可读文本。 */
  worldState: string
  /** 底部输入框里的补充文本或行动意图。 */
  instruction: string
}

const STORY_TEMPLATE = `你根据我给出的世界元设定，续写下一段剧情，并给出对应的状态更新。按设定里的人和事往下写，不要把它写成闯关副本或游戏关卡。

### 当前世界状态
{{自动注入：当前副本规则 + 选中的人物最新面板 + 选中的地图设定 + 最近 2 段剧情摘要}}

### 本次推进指令
{{自动注入：用户在底部输入框写的补充文本或行动意图}}

### 输出要求（严格遵守）
1. 必须仅输出一个合法的 JSON 代码块（用 \`\`\`json 包裹），不要在 JSON 内写注释。
2. 遵循 instance_forge_v1 协议：仅在 \`characters_upsert\` 和 \`world_update\` 中填写**新增或发生变化**的字段。
3. \`story_append.content\` 为本次生成的完整剧情正文，顺着已有的元设定往下写，字数在 800-1500 字左右。
4. 如出现新场景或新角色，必须在对应字段中补充英文的 \`image_prompt\`。如果这个世界还没有背景生图 Prompt，或这一段需要换背景，在 \`world_update.image_prompt\` 写出英文提示；已有提示没有变化就不要改。
5. \`world_update.id\`、\`characters_upsert\` 的 id、\`maps_upsert\` 的 id，以及 \`story_append\` 的 \`location_id\` 和 \`present_character_ids\`，必须沿用【当前世界状态】里给出的 id。不要给已有的副本、人物或地点新编 id。
6. 大世界规则的新增放在根字段 \`book_rules_add\`。\`world_update.rules_add\` 只属于当前小世界。人物的 \`panel_patch\` 和 \`items_add\` 也只更新当前小世界里的状态。不要输出 \`book_premise\`，除非我明确要求改大世界原文。
`

const BOOK_TEMPLATE = `你帮我续写这本书的大世界元设定。不要写剧情正文，不要新建小世界。

### 当前大世界
{{设定}}

### 这次想补充的
{{指令}}

### 输出要求（严格遵守）
1. 必须仅输出一个合法的 JSON 代码块（用 \`\`\`json 包裹），协议名是 instance_forge_v1。不要在 JSON 内写注释。
2. 不要输出 \`book_premise\`。大世界元设定原文保持不动。只有我在上面明确要求修改原文时，才输出 \`book_premise\`，而且必须是替换后的完整正文，不是片段。
3. 新的原设定规则放在 \`book_rules_add\`，字符串数组，不要重复已有规则。
4. 人物放在 \`characters_upsert\`。已有人物必须沿用给出的 id，可以更新 \`name\`、\`bio\`、\`image_prompt\`。新人物自己编一个简短 id，并写上姓名。
5. 不要输出 \`story_append\`、\`world_update\` 或 \`maps_upsert\`。
`

const WORLD_TEMPLATE = `你帮我续写这个小世界的元设定。不要写剧情正文。

### 当前设定
{{设定}}

### 这次想补充的
{{指令}}

### 输出要求（严格遵守）
1. 必须仅输出一个合法的 JSON 代码块（用 \`\`\`json 包裹），协议名是 instance_forge_v1。不要在 JSON 内写注释。
2. 不要输出 \`world_update.summary\`。小世界元设定原文保持不动。只有我明确要求修改这篇元设定时，才输出 \`world_update.summary\`，而且必须是完整正文。
3. \`world_update.id\` 必须沿用当前小世界的 id。
4. 需要背景图时，在 \`world_update.image_prompt\` 写出英文生图提示。上下文里已有的背景生图 Prompt 没有变化就不要改。
5. 地点放在 \`maps_upsert\`。已有地点沿用 id，新地点自己编一个简短 id，并写上 \`name\`、\`description\` 和英文 \`image_prompt\`。
6. 这个小世界里的人物状态放在 \`characters_upsert\`，沿用已有 id。面板变化用 \`panel_patch\`，新物品用 \`items_add\`。这只更新当前小世界，不要改写其他世界。
7. 不要输出 \`story_append\`。不要输出 \`book_premise\`，除非我明确要求改大世界原文。新的大世界规则才放 \`book_rules_add\`。
`

function fill(template: string, state: string, instruction: string): string {
  return template.replace('{{自动注入：当前副本规则 + 选中的人物最新面板 + 选中的地图设定 + 最近 2 段剧情摘要}}', state)
    .replace('{{自动注入：用户在底部输入框写的补充文本或行动意图}}', instruction)
    .replace('{{设定}}', state)
    .replace('{{指令}}', instruction)
}

/** 剧情推进。按已有元设定续写，不把世界写成闯关副本。 */
export function buildExportPrompt(input: ExportPromptInput): string {
  return fill(STORY_TEMPLATE, input.worldState, input.instruction)
}

/** 书籍的大世界元设定。默认不要求模型重写原文。 */
export function buildBookSettingPrompt(input: ExportPromptInput): string {
  return fill(BOOK_TEMPLATE, input.worldState, input.instruction)
}

/** 小世界元设定、背景生图、地点和这个世界里的人物状态。 */
export function buildWorldSettingPrompt(input: ExportPromptInput): string {
  return fill(WORLD_TEMPLATE, input.worldState, input.instruction)
}
