import { useState } from 'react'

import { CharacterEditor } from '@/components/CharacterEditor'
import { Button } from '@/components/ui/button'
import { useBookCharacters, useCharacters, useCurrentWorld } from '@/hooks/useWorldData'
import { db } from '@/lib/db'
import { createId } from '@/lib/ids'
import { enterCharacters, isInWorld, removeCharacterFromWorld } from '@/lib/library'
import { useWorkspace } from '@/stores/workspace'

export function CharacterPanel({ showEditor }: { showEditor: boolean }) {
  const world = useCurrentWorld()
  const worldId = world?.id ?? null
  const characters = useCharacters(worldId) ?? []
  const roster = useBookCharacters(world?.bookId ?? null) ?? []
  const selectedCharacterId = useWorkspace((state) => state.selectedCharacterId)
  const selectCharacter = useWorkspace((state) => state.selectCharacter)
  const selected = characters.find((character) => character.id === selectedCharacterId) ?? null
  const [picked, setPicked] = useState<string[]>([])
  const candidates = roster.filter((character) => (worldId ? !isInWorld(character, worldId) : false))

  async function createCharacter() {
    if (!world) return
    const id = createId('char')
    await db.characters.add({
      id,
      bookId: world.bookId,
      worldId: world.id,
      enteredWorldIds: [world.id],
      name: '新人物',
      bio: '',
      panel: {},
      items: [],
      skills: [],
      imagePrompt: '',
      updatedAt: Date.now(),
    })
    selectCharacter(id)
  }

  async function bringIn() {
    if (!worldId || picked.length === 0) return
    await enterCharacters(picked, worldId)
    setPicked([])
  }

  return (
    <section className="flex flex-col gap-3" aria-labelledby="character-panel-title">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <h2 id="character-panel-title" className="text-sm font-semibold">
          人物与动态面板
        </h2>
        <Button size="sm" variant="outline" onClick={() => void createCharacter()} disabled={!world}>
          新建
        </Button>
      </div>
      <p className="px-4 text-xs leading-relaxed text-muted-foreground">这里是已经进入这个世界的人物。</p>
      {characters.length === 0 ? (
        <p className="px-4 text-xs leading-relaxed text-muted-foreground">还没有人物进入。可以新建，或从本书选择。</p>
      ) : (
        <ul className="flex flex-col gap-1 px-4">
          {characters.map((character) => (
            <li key={character.id} className="flex items-center gap-1">
              <button
                type="button"
                className={`min-w-0 flex-1 rounded-md px-2 py-1.5 text-left text-sm ${
                  character.id === selectedCharacterId ? 'bg-secondary' : 'hover:bg-accent'
                }`}
                onClick={() => selectCharacter(character.id)}
              >
                {character.name}
              </button>
              {worldId ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (selectedCharacterId === character.id) selectCharacter(null)
                    void removeCharacterFromWorld(character.id, worldId)
                  }}
                >
                  离开
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {candidates.length > 0 && worldId ? (
        <div className="flex flex-col gap-2 px-4">
          <p className="text-xs font-medium">选择人物进入这个世界</p>
          <ul className="flex flex-col gap-1">
            {candidates.map((character) => (
              <li key={character.id}>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={picked.includes(character.id)}
                    onChange={() =>
                      setPicked((current) =>
                        current.includes(character.id)
                          ? current.filter((id) => id !== character.id)
                          : [...current, character.id],
                      )
                    }
                  />
                  {character.name}
                </label>
              </li>
            ))}
          </ul>
          <Button type="button" size="sm" variant="outline" onClick={() => void bringIn()} disabled={picked.length === 0}>
            进入这个世界
          </Button>
        </div>
      ) : null}
      {showEditor && selected ? (
        <CharacterEditor key={`${selected.id}:${selected.updatedAt}`} character={selected} worldId={worldId} />
      ) : null}
    </section>
  )
}

export function SelectedCharacter() {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const selectedCharacterId = useWorkspace((state) => state.selectedCharacterId)
  const characters = useCharacters(worldId) ?? []
  const selected = characters.find((character) => character.id === selectedCharacterId)
  if (!selected) {
    return <p className="p-4 text-xs text-muted-foreground">选择一个人物后，面板会显示在这里。</p>
  }
  return <CharacterEditor key={`${selected.id}:${worldId ?? ''}:${selected.updatedAt}`} character={selected} worldId={worldId} />
}
