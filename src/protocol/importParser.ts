import { jsonrepair } from 'jsonrepair'

import { instanceForgeV1Schema, type InstanceForgeV1 } from './schema'

export type ParseProtocolResult =
  | { ok: true; data: InstanceForgeV1 }
  | { ok: false; error: string }

/** 优先取 ```json 代码块；没有代码块时取第一个 { 到最后一个 }。 */
export function extractJsonText(raw: string): string | null {
  const fenced = raw.match(/```json\s*([\s\S]*?)```/i)
  if (fenced?.[1]?.trim()) return fenced[1].trim()

  const generic = raw.match(/```\s*([\s\S]*?)```/)
  if (generic?.[1]?.trim().startsWith('{')) return generic[1].trim()

  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start >= 0 && end > start) return raw.slice(start, end + 1)
  return null
}

function formatIssues(issues: { path: PropertyKey[]; message: string }[]): string {
  return issues
    .map((issue) => {
      const path = issue.path.map(String).join('.') || '(根)'
      return `${path}：${issue.message}`
    })
    .join('\n')
}

/**
 * 1. 提取 JSON 文本。2. jsonrepair 修复常见语法错误。3. Zod 校验。
 * 不写数据库。
 */
export function parseProtocolText(raw: string): ParseProtocolResult {
  const extracted = extractJsonText(raw)
  if (!extracted) {
    return { ok: false, error: '没有找到 JSON。请粘贴 ```json 代码块，或一段以 { 开头的文本。' }
  }

  let repaired: string
  try {
    repaired = jsonrepair(extracted)
  } catch (error) {
    const message = error instanceof Error ? error.message : '无法修复 JSON'
    return { ok: false, error: `JSON 修复失败：${message}` }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(repaired)
  } catch (error) {
    const message = error instanceof Error ? error.message : '无法解析 JSON'
    return { ok: false, error: `JSON 解析失败：${message}` }
  }

  const result = instanceForgeV1Schema.safeParse(parsed)
  if (!result.success) {
    return { ok: false, error: formatIssues(result.error.issues) }
  }
  return { ok: true, data: result.data }
}
