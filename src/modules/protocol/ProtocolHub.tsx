import { ClipboardCopy, ClipboardPaste } from 'lucide-react'

import { ArchiveControls } from '@/components/ArchiveDialog'
import { Button } from '@/components/ui/button'
import { useCharacters, usePlaces } from '@/hooks/useWorldData'
import { beginImport, exportCurrentPrompt } from '@/protocol/actions'
import { PROTOCOL_ID } from '@/protocol/schema'
import { undoLatest } from '@/protocol/snapshot'
import { useWorkspace } from '@/stores/workspace'

export function ProtocolHub() {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const characters = useCharacters(worldId) ?? []
  const places = usePlaces(worldId) ?? []
  const instruction = useWorkspace((state) => state.instruction)
  const setInstruction = useWorkspace((state) => state.setInstruction)
  const includeRules = useWorkspace((state) => state.includeRules)
  const setIncludeRules = useWorkspace((state) => state.setIncludeRules)
  const includeRecentStory = useWorkspace((state) => state.includeRecentStory)
  const setIncludeRecentStory = useWorkspace((state) => state.setIncludeRecentStory)
  const selectedCharacterIds = useWorkspace((state) => state.selectedCharacterIds)
  const toggleCharacterExport = useWorkspace((state) => state.toggleCharacterExport)
  const selectedPlaceIds = useWorkspace((state) => state.selectedPlaceIds)
  const togglePlaceExport = useWorkspace((state) => state.togglePlaceExport)
  const copyFallback = useWorkspace((state) => state.copyFallback)
  const setNotice = useWorkspace((state) => state.setNotice)

  return (
    <section className="flex flex-col gap-4 p-4" aria-labelledby="protocol-hub-title">
      <div>
        <h2 id="protocol-hub-title" className="text-sm font-semibold">
          协议中枢
        </h2>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{PROTOCOL_ID}</p>
      </div>

      <fieldset className="flex flex-col gap-2 text-xs">
        <legend className="mb-1 text-muted-foreground">导出上下文</legend>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={includeRules}
            onChange={(event) => setIncludeRules(event.target.checked)}
          />
          全部规则
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={includeRecentStory}
            onChange={(event) => setIncludeRecentStory(event.target.checked)}
          />
          最近 2 段剧情
        </label>
        {characters.map((character) => (
          <label key={character.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selectedCharacterIds.includes(character.id)}
              onChange={() => toggleCharacterExport(character.id)}
            />
            人物：{character.name}
          </label>
        ))}
        {places.map((place) => (
          <label key={place.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selectedPlaceIds.includes(place.id)}
              onChange={() => togglePlaceExport(place.id)}
            />
            地点：{place.name}
          </label>
        ))}
      </fieldset>

      <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        本次推进指令
        <textarea
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          rows={4}
          placeholder="下一步想发生的事"
          className="resize-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
        />
      </label>

      <div className="flex flex-col gap-2">
        <Button onClick={() => void exportCurrentPrompt()}>
          <ClipboardCopy />
          导出 Prompt
        </Button>
        <Button variant="outline" onClick={() => void beginImport()}>
          <ClipboardPaste />
          粘贴导入
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            if (!worldId) return
            void undoLatest(worldId)
              .then(() => setNotice('已撤销上次导入'))
              .catch((caught: unknown) => setNotice(caught instanceof Error ? caught.message : '撤销失败'))
          }}
          disabled={!worldId}
        >
          撤销上次导入
        </Button>
        <ArchiveControls />
      </div>

      {copyFallback ? (
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          手动复制
          <textarea readOnly value={copyFallback} rows={8} className="rounded-md border bg-background p-2 text-xs" />
        </label>
      ) : null}
    </section>
  )
}
