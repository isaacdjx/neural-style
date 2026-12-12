import Dexie, { type Table } from 'dexie'

/** 规则状态：未触发 / 已触发 / 已破解。 */
export type RuleStatus = 'open' | 'triggered' | 'solved'

export interface WorldRule {
  id: string
  text: string
  status: RuleStatus
}

/** 旧副本归入的那本书。用户可以改名。 */
export const MIGRATED_BOOK_NAME = '默认书籍'

/**
 * 书籍：用户设定的大世界元设定。
 * 小世界挂在某一本书下面。
 */
export interface Book {
  id: string
  name: string
  /** 大世界元设定。原文保持原样，不因拆出规则而改写。 */
  premise: string
  /** 从原设定维护出来的单条规则。旧书可以没有这个字段。 */
  rules?: WorldRule[]
  updatedAt: number
}

/** 小世界。summary 是完整元设定，可以很长；旧的简介也存在这里。阶段、目标、规则和全局状态另外保存。 */
export interface World {
  id: string
  bookId: string
  name: string
  /** 完整元设定。以前的短简介留在这个字段。 */
  summary: string
  stage: string
  goal: string
  rules: WorldRule[]
  globalStats: Record<string, string | number>
  /** 背景生图提示词。图片由用户在外部生成后上传。 */
  imagePrompt: string
  background?: Blob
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

/** 一个人物在某一个小世界里的状态。和其他小世界互不影响。 */
export interface CharacterWorldState {
  panel: Record<string, string | number | boolean>
  items: string[]
  skills: string[]
}

export interface Character {
  id: string
  bookId: string
  /**
   * 最初写入的小世界。还没进入任何世界时为空字符串。
   * 协议和旧项目包仍用这个字段认出人物属于哪个副本。
   */
  worldId: string
  /** 已经进入的小世界。同一人物可以进入这本书下的多个世界。 */
  enteredWorldIds: string[]
  name: string
  bio: string
  /** 进入新小世界时复制出去的初始状态。已经进入的世界看 worldStates。 */
  panel: Record<string, string | number | boolean>
  items: string[]
  skills: string[]
  /** 各小世界自己的面板、物品和技能。键是小世界 id。旧数据可以没有。 */
  worldStates?: Record<string, CharacterWorldState>
  imagePrompt: string
  portrait?: Blob
  /** 模型用过、但已经对应到这个人物的外部 id。不参与协议输出。 */
  externalIds?: string[]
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

/** 导入前快照。用来一键回滚。 */
export interface Snapshot {
  id: string
  worldId: string
  label: string
  createdAt: number
  payload: unknown
}

/**
 * 本地库。图片以 Blob 存放，避免 localStorage 的体积上限。
 * 版本 2 增加书籍，并把已有副本收进一本书。
 */
export class InstanceForgeDB extends Dexie {
  books!: Table<Book, string>
  worlds!: Table<World, string>
  places!: Table<Place, string>
  characters!: Table<Character, string>
  storyNodes!: Table<StoryNode, string>
  snapshots!: Table<Snapshot, string>

  constructor(name = 'instanceforge') {
    super(name)
    this.version(1).stores({
      worlds: 'id, updatedAt',
      places: 'id, worldId, updatedAt',
      characters: 'id, worldId, name, updatedAt',
      storyNodes: 'id, worldId, sortOrder, createdAt',
      snapshots: 'id, worldId, createdAt',
    })
    this.version(2)
      .stores({
        books: 'id, updatedAt',
        worlds: 'id, bookId, updatedAt',
        places: 'id, worldId, updatedAt',
        characters: 'id, bookId, worldId, *enteredWorldIds, name, updatedAt',
        storyNodes: 'id, worldId, sortOrder, createdAt',
        snapshots: 'id, worldId, createdAt',
      })
      .upgrade(async (tx) => {
        const worlds = (await tx.table('worlds').toArray()) as World[]
        const characters = (await tx.table('characters').toArray()) as Character[]
        const orphanWorld = worlds.some((world) => !world.bookId)
        const orphanCharacter = characters.some(
          (character) => !character.bookId || !Array.isArray(character.enteredWorldIds),
        )
        if (!orphanWorld && !orphanCharacter) return

        const bookId = `book_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`
        await tx.table('books').add({
          id: bookId,
          name: MIGRATED_BOOK_NAME,
          premise: '',
          updatedAt: Date.now(),
        })
        for (const world of worlds) {
          if (!world.bookId) await tx.table('worlds').update(world.id, { bookId })
        }
        for (const character of characters) {
          const patch: Partial<Character> = {}
          if (!character.bookId) patch.bookId = bookId
          if (!Array.isArray(character.enteredWorldIds)) {
            patch.enteredWorldIds = character.worldId ? [character.worldId] : []
          }
          if (Object.keys(patch).length > 0) await tx.table('characters').update(character.id, patch)
        }
      })
  }
}

/** 浏览器里的库。没有选择文件夹时用它，选择文件夹也不会把它清掉。 */
export const browserDb = new InstanceForgeDB('instanceforge')

/** 当前打开的文件夹在内存里的工作副本。文件才是这份数据的本体。 */
export const folderDb = new InstanceForgeDB('instanceforge-folder')

let activeDb: InstanceForgeDB = browserDb
let libraryGeneration = 0
const libraryListeners = new Set<() => void>()

export function getActiveDb(): InstanceForgeDB {
  return activeDb
}

export function getLibraryGeneration(): number {
  return libraryGeneration
}

export function onLibraryChange(listener: () => void): () => void {
  libraryListeners.add(listener)
  return () => {
    libraryListeners.delete(listener)
  }
}

/** 切换当前库。force 用来在同一份库被重新加载后刷新界面。 */
export function setActiveDb(next: InstanceForgeDB, force = false): void {
  if (!force && next === activeDb) return
  activeDb = next
  libraryGeneration += 1
  for (const listener of libraryListeners) listener()
}

/**
 * 调用点仍然写 `db.*`。
 * 没打开文件夹时落到浏览器库，打开文件夹后落到文件夹的工作副本。
 */
export const db: InstanceForgeDB = new Proxy({} as InstanceForgeDB, {
  get(_target, property) {
    const value = Reflect.get(activeDb, property, activeDb) as unknown
    return typeof value === 'function' ? value.bind(activeDb) : value
  },
  set(_target, property, value) {
    return Reflect.set(activeDb, property, value, activeDb)
  },
})
