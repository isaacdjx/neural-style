import type { Character, Place, StoryNode, World, WorldRule } from '@/lib/db'

const SENTENCE_END = /[^。！？!?；;]+[。！？!?；;]?/g

/** 按句子截断。超长时停在句号、问号或叹号，并标明后面还有。 */
export function excerptStory(content: string, limit = 180): string {
  const normalized = content.replace(/\s+/g, ' ').trim()
  if (normalized.length <= limit) return normalized
  const parts = normalized.match(SENTENCE_END) ?? [normalized]
  let out = ''
  for (const part of parts) {
    if (!out) {
      out = part
      continue
    }
    if (out.length + part.length > limit) break
    out += part
  }
  if (out.length < normalized.length) return `${out}……（后面还有）`
  return out
}

export function formatWorldState(input: {
  includeRules: boolean
  world: World | null
  premise?: string
  bookRules?: WorldRule[]
  characters: Character[]
  places: Place[]
  recentNodes: StoryNode[]
  /** 没有小世界时放进上下文的一句说明。缺省则写「尚未选择副本」。 */
  emptyWorldText?: string
}): string {
  const blocks: string[] = []
  const world = input.world

  const premise = input.premise?.trim()
  const bookRules = (input.bookRules ?? []).map((rule) => `- ${rule.text}（${rule.status}）`).join('\n')
  if (premise || bookRules) {
    blocks.push(
      [premise ? `大世界原设定：\n${premise}` : '', bookRules ? `大世界规则：\n${bookRules}` : '']
        .filter(Boolean)
        .join('\n\n'),
    )
  }

  if (!world) {
    blocks.push(input.emptyWorldText ?? '（尚未选择副本）')
  } else {
    const setting = (world.summary ?? '').trim()
    const background = world.imagePrompt?.trim()
    const lines = [
      `副本：${world.name}（id：${world.id}）`,
      setting ? `小世界元设定：\n${setting}` : '',
      background ? `背景生图：${background}` : '背景生图：无',
    ]
    if (input.includeRules) {
      const rules = world.rules.map((rule) => `- ${rule.text}（${rule.status}）`).join('\n')
      const stats = Object.entries(world.globalStats)
        .map(([key, value]) => `- ${key}：${value}`)
        .join('\n')
      lines.push(
        world.stage ? `阶段：${world.stage}` : '',
        world.goal ? `目标：${world.goal}` : '',
        rules ? `规则：\n${rules}` : '规则：无',
        stats ? `全局状态：\n${stats}` : '',
      )
    } else {
      lines.push('（未包含规则与全局状态）')
    }
    blocks.push(lines.filter(Boolean).join('\n'))
  }

  if (input.characters.length === 0) {
    blocks.push('人物：未选择')
  } else {
    blocks.push(
      input.characters
        .map((character) => {
          const panel = Object.entries(character.panel)
            .map(([key, value]) => `${key}=${value}`)
            .join('，')
          const items = character.items.length > 0 ? `物品：${character.items.join('、')}` : ''
          const skills = character.skills.length > 0 ? `技能：${character.skills.join('、')}` : ''
          const portrait = character.imagePrompt?.trim() ? `生图：${character.imagePrompt.trim()}` : ''
          return [`人物：${character.name}（id：${character.id}）`, character.bio, panel, items, skills, portrait]
            .filter(Boolean)
            .join('\n')
        })
        .join('\n\n'),
    )
  }

  if (input.places.length === 0) {
    blocks.push('地图：未选择')
  } else {
    blocks.push(
      input.places
        .map((place) =>
          [`地点：${place.name}（id：${place.id}）`, place.description, place.imagePrompt ? `生图：${place.imagePrompt}` : '']
            .filter(Boolean)
            .join('\n'),
        )
        .join('\n\n'),
    )
  }

  if (input.recentNodes.length === 0) {
    blocks.push('最近剧情：无')
  } else {
    blocks.push(
      input.recentNodes
        .map((node, index) => {
          return `最近剧情 ${index + 1}：${node.chapterTitle || '未命名'}\n${excerptStory(node.content)}`
        })
        .join('\n\n'),
    )
  }

  return blocks.join('\n\n')
}
