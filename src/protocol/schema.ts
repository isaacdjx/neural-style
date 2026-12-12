import { z } from 'zod'

export const PROTOCOL_ID = 'instance_forge_v1' as const

const statValue = z.union([z.string(), z.number()])
const panelValue = z.union([z.string(), z.number(), z.boolean()])

/** 只携带新增或变化的世界字段。未出现的字段保持原样。 */
export const worldUpdateSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  stage: z.string().optional(),
  goal: z.string().optional(),
  summary: z.string().optional(),
  rules_add: z.array(z.string()).optional(),
  global_stats: z.record(z.string(), statValue).optional(),
  /** 当前小世界的背景生图提示词。只存文字，不带图片。 */
  image_prompt: z.string().optional(),
})

export const mapUpsertSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  description: z.string().optional(),
  image_prompt: z.string().optional(),
})

export const characterUpsertSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  bio: z.string().optional(),
  panel_patch: z.record(z.string(), panelValue).optional(),
  items_add: z.array(z.string()).optional(),
  image_prompt: z.string().optional(),
})

export const storyAppendSchema = z.object({
  id: z.string(),
  chapter_title: z.string().optional(),
  stage: z.string().optional(),
  location_id: z.string().optional(),
  present_character_ids: z.array(z.string()).optional(),
  content: z.string(),
  change_summary: z.array(z.string()).optional(),
  next_choices: z.array(z.string()).optional(),
})

export const instanceForgeV1Schema = z.object({
  protocol: z.literal(PROTOCOL_ID),
  /** 追加到当前书籍的大世界规则。不改原设定正文，也不改小世界自己的规则。 */
  book_rules_add: z.array(z.string()).optional(),
  /**
   * 整篇替换大世界元设定。缺省时不改原文。
   * 只有用户确认导入后才会写入。
   */
  book_premise: z.string().optional(),
  world_update: worldUpdateSchema.optional(),
  maps_upsert: z.array(mapUpsertSchema).optional(),
  characters_upsert: z.array(characterUpsertSchema).optional(),
  story_append: storyAppendSchema.optional(),
})

export type WorldUpdate = z.infer<typeof worldUpdateSchema>
export type MapUpsert = z.infer<typeof mapUpsertSchema>
export type CharacterUpsert = z.infer<typeof characterUpsertSchema>
export type StoryAppend = z.infer<typeof storyAppendSchema>
export type InstanceForgeV1 = z.infer<typeof instanceForgeV1Schema>
