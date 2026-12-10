import type { Character, Place, StoryNode, World } from '@/lib/db'

export function formatWorldState(input: {
  includeRules: boolean
  world: World | null
  characters: Character[]
  places: Place[]
  recentNodes: StoryNode[]
}): string {
  const blocks: string[] = []
  const world = input.world

  if (!world) {
    blocks.push('（尚未选择副本）')
  } else if (input.includeRules) {
    const rules = world.rules.map((rule) => `- ${rule.text}（${rule.status}）`).join('\n')
    const stats = Object.entries(world.globalStats)
      .map(([key, value]) => `- ${key}：${value}`)
      .join('\n')
    blocks.push(
      [
        `副本：${world.name}`,
        world.stage ? `阶段：${world.stage}` : '',
        world.goal ? `目标：${world.goal}` : '',
        world.summary ? `简介：${world.summary}` : '',
        rules ? `规则：\n${rules}` : '规则：无',
        stats ? `全局状态：\n${stats}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    )
  } else {
    blocks.push(`副本：${world.name}（未包含规则）`)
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
          return [`人物：${character.name}`, character.bio, panel, items].filter(Boolean).join('\n')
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
          [`地点：${place.name}`, place.description, place.imagePrompt ? `生图：${place.imagePrompt}` : '']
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
          const excerpt = node.content.replace(/\s+/g, ' ').slice(0, 120)
          return `最近剧情 ${index + 1}：${node.chapterTitle || '未命名'}\n${excerpt}`
        })
        .join('\n\n'),
    )
  }

  return blocks.join('\n\n')
}
