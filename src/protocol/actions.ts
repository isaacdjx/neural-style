import { readClipboard, writeClipboard } from '@/lib/clipboard'
import { formatWorldState } from '@/protocol/context'
import { diffProtocol } from '@/protocol/diff'
import { buildBookSettingPrompt, buildExportPrompt, buildWorldSettingPrompt } from '@/protocol/exportPrompt'
import { extractJsonText, parseProtocolText } from '@/protocol/importParser'
import { db } from '@/lib/db'
import { charactersInWorld, stateForWorld } from '@/lib/library'
import { useImportFlow } from '@/stores/importFlow'
import { useWorkspace } from '@/stores/workspace'

export async function exportCurrentPrompt(): Promise<void> {
  const state = useWorkspace.getState()
  const world = state.currentWorldId ? await db.worlds.get(state.currentWorldId) : undefined
  const book = world?.bookId ? await db.books.get(world.bookId) : undefined
  const characters = state.currentWorldId
    ? (await charactersInWorld(state.currentWorldId)).filter((item) => state.selectedCharacterIds.includes(item.id))
    : []
  const places = state.currentWorldId
    ? (await db.places.where('worldId').equals(state.currentWorldId).toArray()).filter((item) =>
        state.selectedPlaceIds.includes(item.id),
      )
    : []
  const nodes = state.currentWorldId
    ? await db.storyNodes.where('worldId').equals(state.currentWorldId).sortBy('sortOrder')
    : []
  const recentNodes = state.includeRecentStory ? nodes.slice(-2) : []
  const worldState = formatWorldState({
    includeRules: state.includeRules,
    world: world ?? null,
    premise: book?.premise,
    bookRules: book?.rules ?? [],
    characters: world
      ? characters.map((character) => {
          const viewed = stateForWorld(character, world.id)
          return { ...character, panel: viewed.panel, items: viewed.items, skills: viewed.skills }
        })
      : characters,
    places,
    recentNodes,
  })
  const prompt = buildExportPrompt({
    worldState,
    instruction: state.instruction.trim() || '（无）',
  })
  await publishPrompt(prompt)
}

async function publishPrompt(prompt: string): Promise<void> {
  const state = useWorkspace.getState()
  const copied = await writeClipboard(prompt)
  if (copied) {
    state.setCopyFallback(null)
    state.setNotice('已复制 Prompt')
  } else {
    state.setCopyFallback(prompt)
    state.setNotice('无法写入剪贴板，请从下面的文本手动复制')
  }
}

export async function exportBookSettingPrompt(instruction: string): Promise<void> {
  const state = useWorkspace.getState()
  const book = state.currentBookId ? await db.books.get(state.currentBookId) : undefined
  if (!book) {
    state.setNotice('先打开一本书')
    return
  }
  const characters = await db.characters.where('bookId').equals(book.id).sortBy('name')
  const worldState = formatWorldState({
    includeRules: true,
    world: null,
    premise: book.premise,
    bookRules: book.rules ?? [],
    characters,
    places: [],
    recentNodes: [],
    emptyWorldText: '这次只写这本书，不进入小世界。',
  })
  await publishPrompt(
    buildBookSettingPrompt({
      worldState,
      instruction: instruction.trim() || '在现有大世界元设定上补充，不要覆盖原文。',
    }),
  )
}

export async function exportWorldSettingPrompt(instruction: string): Promise<void> {
  const state = useWorkspace.getState()
  const world = state.currentWorldId ? await db.worlds.get(state.currentWorldId) : undefined
  if (!world) {
    state.setNotice('先进入一个小世界')
    return
  }
  const book = world.bookId ? await db.books.get(world.bookId) : undefined
  const characters = (await charactersInWorld(world.id)).map((character) => {
    const viewed = stateForWorld(character, world.id)
    return { ...character, panel: viewed.panel, items: viewed.items, skills: viewed.skills }
  })
  const places = await db.places.where('worldId').equals(world.id).toArray()
  const worldState = formatWorldState({
    includeRules: true,
    world,
    premise: book?.premise,
    bookRules: book?.rules ?? [],
    characters,
    places,
    recentNodes: [],
  })
  await publishPrompt(
    buildWorldSettingPrompt({
      worldState,
      instruction: instruction.trim() || '在现有小世界元设定上补充，不要覆盖原文。',
    }),
  )
}

export async function beginImport(): Promise<void> {
  const flow = useImportFlow.getState()
  const text = await readClipboard()
  if (!text?.trim() || !extractJsonText(text)) {
    flow.openPaste()
    return
  }
  await stageParsedImport(text)
}

export async function stageParsedImport(text: string): Promise<void> {
  const flow = useImportFlow.getState()
  const parsed = parseProtocolText(text)
  if (!parsed.ok) {
    flow.openPaste(text)
    flow.setError(parsed.error)
    return
  }
  try {
    const workspace = useWorkspace.getState()
    const entries = await diffProtocol(parsed.data, workspace.currentWorldId, workspace.currentBookId)
    flow.openConfirm(parsed.data, entries)
  } catch (caught) {
    flow.openPaste(text)
    flow.setError(caught instanceof Error ? caught.message : '无法对比变更')
  }
}
