export interface StoryName {
  id: string
  name: string
  kind: 'character' | 'place'
}

type Segment = { type: 'text'; text: string } | { type: 'name'; hit: StoryName }

/** 长名字优先，匹配不重叠。 */
export function splitByNames(text: string, names: StoryName[]): Segment[] {
  const sorted = names.filter((item) => item.name.length > 0).sort((a, b) => b.name.length - a.name.length)
  const segments: Segment[] = []
  let index = 0
  while (index < text.length) {
    const hit = sorted.find((item) => text.startsWith(item.name, index))
    if (hit) {
      segments.push({ type: 'name', hit })
      index += hit.name.length
      continue
    }
    let next = index + 1
    while (next < text.length && !sorted.some((item) => text.startsWith(item.name, next))) next += 1
    segments.push({ type: 'text', text: text.slice(index, next) })
    index = next
  }
  return segments
}
