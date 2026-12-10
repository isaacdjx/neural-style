import type { InstanceForgeV1 } from './schema'

export function summarizePayload(data: InstanceForgeV1): string[] {
  const lines: string[] = []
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
