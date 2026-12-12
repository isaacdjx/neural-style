import { readClipboard, writeClipboard } from '@/lib/clipboard'
import { formatWorldState } from '@/protocol/context'
import { diffProtocol } from '@/protocol/diff'
import { buildExportPrompt } from '@/protocol/exportPrompt'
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
  const copied = await writeClipboard(prompt)
  if (copied) {
    state.setCopyFallback(null)
    state.setNotice('已复制 Prompt')
  } else {
    state.setCopyFallback(prompt)
    state.setNotice('无法写入剪贴板，请从下面的文本手动复制')
  }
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
    const entries = await diffProtocol(parsed.data, useWorkspace.getState().currentWorldId)
    flow.openConfirm(parsed.data, entries)
  } catch (caught) {
    flow.openPaste(text)
    flow.setError(caught instanceof Error ? caught.message : '无法对比变更')
  }
}
