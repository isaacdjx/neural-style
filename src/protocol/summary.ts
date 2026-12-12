import type { InstanceForgeV1 } from './schema'

export function summarizePayload(data: InstanceForgeV1): string[] {
  const lines: string[] = []
  if (typeof data.book_premise === 'string') lines.push('将改写大世界元设定原文')
  if (data.book_rules_add?.length) lines.push(`大世界规则 ${data.book_rules_add.length} 条`)
  if (data.world_update) {
    const fields = Object.entries(data.world_update)
      .filter(([key, value]) => key !== 'id' && value !== undefined)
      .map(([key]) => key)
    lines.push(fields.length > 0 ? `世界字段：${fields.join('、')}` : '世界字段：仅 id')
  } else {
    lines.push('世界字段：无')
  }
  lines.push(`地点 ${data.maps_upsert?.length ?? 0} 条`)
  lines.push(`人物 ${data.characters_upsert?.length ?? 0} 条`)
  lines.push(data.story_append ? '将追加剧情' : '不追加剧情')
  return lines
}
