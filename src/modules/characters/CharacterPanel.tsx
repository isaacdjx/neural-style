import { useCharacters } from '@/hooks/useWorldData'
import { formatValue } from '@/lib/values'
import { useWorkspace } from '@/stores/workspace'

export function CharacterPanel() {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const characters = useCharacters(worldId)

  return (
    <section className="flex flex-col gap-3" aria-labelledby="character-panel-title">
      <h2 id="character-panel-title" className="text-sm font-semibold">
        人物与动态面板
      </h2>
      {(characters ?? []).length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          还没有人物。导入协议后，人物和面板会列在这里。
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {(characters ?? []).map((character) => (
            <li key={character.id} className="rounded-lg border border-dashed p-3">
              <p className="text-sm font-medium">{character.name}</p>
              {character.bio ? (
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{character.bio}</p>
              ) : null}
              {Object.keys(character.panel).length > 0 ? (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-xs">
                  {Object.entries(character.panel).map(([key, value]) => (
                    <div key={key} className="contents">
                      <dt className="text-muted-foreground">{key}</dt>
                      <dd>{formatValue(value)}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {character.items.length > 0 ? (
                <p className="mt-2 text-xs">物品：{character.items.join('、')}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
