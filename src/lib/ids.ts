export function createId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 10)
  return `${prefix}_${rand}`
}
