import Dexie, { type Table } from 'dexie'

/** 规则状态：未触发 / 已触发 / 已破解。 */
export type RuleStatus = 'open' | 'triggered' | 'solved'

export interface WorldRule {
  id: string
  text: string
  status: RuleStatus
}

export interface World {
  id: string
  name: string
  summary: string
  stage: string
  goal: string
  rules: WorldRule[]
  globalStats: Record<string, string | number>
  updatedAt: number
}

export interface Place {
  id: string
  worldId: string
  name: string
  description: string
  clues: string[]
  imagePrompt: string
  image?: Blob
  updatedAt: number
}

export interface Character {
  id: string
  worldId: string
  name: string
  bio: string
  panel: Record<string, string | number | boolean>
  items: string[]
  skills: string[]
  imagePrompt: string
  portrait?: Blob
  updatedAt: number
}

export interface StoryNode {
  id: string
  worldId: string
  sortOrder: number
  chapterTitle: string
  stage: string
  locationId: string | null
  presentCharacterIds: string[]
  content: string
  changeSummary: string[]
  nextChoices: string[]
  createdAt: number
}

/** 导入前快照。Phase 3 用来一键回滚。 */
export interface Snapshot {
  id: string
  worldId: string
  label: string
  createdAt: number
  payload: unknown
}

/**
 * 本地库。表结构按规格预留，Phase 1 再写入创建与合并逻辑。
 * 图片以 Blob 存放，避免 localStorage 的体积上限。
 */
export class InstanceForgeDB extends Dexie {
  worlds!: Table<World, string>
  places!: Table<Place, string>
  characters!: Table<Character, string>
  storyNodes!: Table<StoryNode, string>
  snapshots!: Table<Snapshot, string>

  constructor() {
    super('instanceforge')
    this.version(1).stores({
      worlds: 'id, updatedAt',
      places: 'id, worldId, updatedAt',
      characters: 'id, worldId, name, updatedAt',
      storyNodes: 'id, worldId, sortOrder, createdAt',
      snapshots: 'id, worldId, createdAt',
    })
  }
}

export const db = new InstanceForgeDB()
