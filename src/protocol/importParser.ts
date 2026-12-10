import type { InstanceForgeV1 } from './schema'

export type ParseProtocolResult =
  | { ok: true; data: InstanceForgeV1 }
  | { ok: false; error: string }

/**
 * 外部模型回复的入口。Phase 1 按下面三步实现，当前只保留类型：
 * 1. 优先提取 ```json 代码块；没有代码块时，截取第一个 { 到最后一个 }。
 * 2. 用 jsonrepair 修掉多余逗号、未转义换行等常见语法错误。
 * 3. 用 instanceForgeV1Schema 校验，失败时带上字段路径。
 *
 * 与 IndexedDB 的字段级合并、导入前 Diff 分别属于 Phase 1 和 Phase 3。
 */
export function parseProtocolText(_raw: string): ParseProtocolResult {
  return { ok: false, error: '协议解析将在 Phase 1 实现。' }
}
