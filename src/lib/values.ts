export function parseStat(raw: string): string | number {
  const trimmed = raw.trim()
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed)
  return trimmed
}

export function formatValue(value: string | number | boolean): string {
  return String(value)
}
