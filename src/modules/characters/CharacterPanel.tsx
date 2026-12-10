import { CharacterEditor } from '@/components/CharacterEditor'
import { Button } from '@/components/ui/button'
import { useCharacters } from '@/hooks/useWorldData'
import { db } from '@/lib/db'
import { createId } from '@/lib/ids'
import { useWorkspace } from '@/stores/workspace'

export function CharacterPanel({ showEditor }: { showEditor: boolean }) {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const characters = useCharacters(worldId) ?? []
  const selectedCharacterId = useWorkspace((state) => state.selectedCharacterId)
  const selectCharacter = useWorkspace((state) => state.selectCharacter)
  const selected = characters.find((character) => character.id === selectedCharacterId) ?? null

  async function createCharacter() {
    if (!worldId) return
    const id = createId('char')
    await db.characters.add({
      id,
      worldId,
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

  return (
    <section className="flex flex-col gap-3" aria-labelledby="character-panel-title">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <h2 id="character-panel-title" className="text-sm font-semibold">
          人物与动态面板
        </h2>
        <Button size="sm" variant="outline" onClick={() => void createCharacter()} disabled={!worldId}>
          新建
        </Button>
      </div>
      {characters.length === 0 ? (
        <p className="px-4 text-xs leading-relaxed text-muted-foreground">还没有人物。</p>
      ) : (
        <ul className="flex flex-col gap-1 px-4">
          {characters.map((character) => (
            <li key={character.id}>
              <button
                type="button"
                className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${
                  character.id === selectedCharacterId ? 'bg-secondary' : 'hover:bg-accent'
                }`}
                onClick={() => selectCharacter(character.id)}
              >
                {character.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {showEditor && selected ? (
        <CharacterEditor key={`${selected.id}:${selected.updatedAt}`} character={selected} />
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
  return <CharacterEditor key={`${selected.id}:${selected.updatedAt}`} character={selected} />
}
