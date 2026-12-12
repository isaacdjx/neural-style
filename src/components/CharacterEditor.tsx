import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { TagEditor } from '@/components/TagEditor'
import { AreaField, TextField } from '@/components/TextField'
import { useObjectUrl } from '@/hooks/useObjectUrl'
import { db, type Character, type CharacterWorldState } from '@/lib/db'
import { stateForWorld } from '@/lib/library'
import { compressImageFile } from '@/lib/images'
import { parseStat } from '@/lib/values'
import { applyPanelEdits } from '@/protocol/merge'

export function CharacterEditor({ character, worldId }: { character: Character; worldId?: string | null }) {
  const active: CharacterWorldState = worldId
    ? stateForWorld(character, worldId)
    : { panel: character.panel ?? {}, items: character.items ?? [], skills: character.skills ?? [] }
  const [name, setName] = useState(character.name)
  const [bio, setBio] = useState(character.bio ?? '')
  const [imagePrompt, setImagePrompt] = useState(character.imagePrompt ?? '')
  const [rows, setRows] = useState(() => Object.entries(active.panel).map(([key, value]) => ({ key, value: String(value) })))
  const [items, setItems] = useState(active.items)
  const [skills, setSkills] = useState(active.skills)
  const [message, setMessage] = useState<string | null>(null)
  const portraitUrl = useObjectUrl(character.portrait)

  function nextPanel(source: CharacterWorldState['panel']): Record<string, string | number | boolean> {
    const next: Record<string, string | number | boolean> = {}
    for (const row of rows) {
      const key = row.key.trim()
      if (!key) continue
      const prior = source[key]
      next[key] = typeof prior === 'boolean' ? row.value === 'true' : parseStat(row.value)
    }
    return next
  }

  function editedState(source: CharacterWorldState): CharacterWorldState {
    return { panel: applyPanelEdits(source.panel, nextPanel(source.panel)), items, skills }
  }

  async function save() {
    const latest = (await db.characters.get(character.id)) ?? character
    if (worldId) {
      const source = stateForWorld(latest, worldId)
      await db.characters.put({
        ...latest,
        name: name.trim() || latest.name,
        bio,
        imagePrompt,
        worldStates: { ...(latest.worldStates ?? {}), [worldId]: editedState(source) },
        updatedAt: Date.now(),
      })
    } else {
      const source = { panel: latest.panel ?? {}, items: latest.items ?? [], skills: latest.skills ?? [] }
      const next = editedState(source)
      await db.characters.put({
        ...latest,
        name: name.trim() || latest.name,
        bio,
        imagePrompt,
        panel: next.panel,
        items: next.items,
        skills: next.skills,
        updatedAt: Date.now(),
      })
    }
    setMessage('已保存')
  }

  async function onPortrait(file: File | undefined) {
    if (!file) return
    const portrait = await compressImageFile(file)
    const latest = (await db.characters.get(character.id)) ?? character
    if (worldId) {
      const source = stateForWorld(latest, worldId)
      await db.characters.put({
        ...latest,
        name: name.trim() || latest.name,
        bio,
        imagePrompt,
        worldStates: { ...(latest.worldStates ?? {}), [worldId]: editedState(source) },
        portrait,
        updatedAt: Date.now(),
      })
    } else {
      const source = { panel: latest.panel ?? {}, items: latest.items ?? [], skills: latest.skills ?? [] }
      const next = editedState(source)
      await db.characters.put({
        ...latest,
        name: name.trim() || latest.name,
        bio,
        imagePrompt,
        panel: next.panel,
        items: next.items,
        skills: next.skills,
        portrait,
        updatedAt: Date.now(),
      })
    }
  }

  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <h3 className="text-sm font-semibold">{character.name || '人物'}</h3>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {worldId
          ? '这是当前小世界里的面板、物品和技能，不会改到其他小世界。姓名、人物设定、立绘和生图 Prompt 仍属于这本书。'
          : '姓名、人物设定、立绘和生图 Prompt 属于这本书。下面的面板、物品和技能只在进入新的小世界时复制一份，不会改掉已经进入的世界。'}
      </p>
      {portraitUrl ? (
        <img src={portraitUrl} alt="" className="h-28 w-28 rounded-md object-cover" />
      ) : (
        <p className="text-xs text-muted-foreground">还没有立绘</p>
      )}
      <label className="text-xs text-muted-foreground">
        上传立绘
        <input
          type="file"
          accept="image/*"
          className="mt-1 block w-full text-xs"
          onChange={(event) => void onPortrait(event.target.files?.[0])}
        />
      </label>
      <TextField label="姓名" value={name} onChange={(event) => setName(event.target.value)} />
      <AreaField
        label="人物设定"
        rows={12}
        value={bio}
        placeholder="可以写完整的人物设定。分段和换行会保留，原来的小传也在这里。"
        onChange={(event) => setBio(event.target.value)}
      />
      <AreaField
        label="生图 Prompt"
        rows={2}
        value={imagePrompt}
        onChange={(event) => setImagePrompt(event.target.value)}
      />
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">动态面板</span>
        {rows.map((row, index) => (
          <div key={index} className="flex gap-1">
            <input
              aria-label={`属性名 ${index + 1}`}
              value={row.key}
              onChange={(event) =>
                setRows((current) =>
                  current.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, key: event.target.value } : item,
                  ),
                )
              }
              className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
              placeholder="属性"
            />
            <input
              aria-label={`属性值 ${index + 1}`}
              value={row.value}
              onChange={(event) =>
                setRows((current) =>
                  current.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, value: event.target.value } : item,
                  ),
                )
              }
              className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
              placeholder="值"
            />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setRows((current) => current.filter((_, itemIndex) => itemIndex !== index))}
            >
              删除
            </Button>
          </div>
        ))}
        <Button type="button" size="sm" variant="ghost" onClick={() => setRows((current) => [...current, { key: '', value: '' }])}>
          添加属性
        </Button>
      </div>
      <TagEditor label="物品" values={items} onChange={setItems} />
      <TagEditor label="技能" values={skills} onChange={setSkills} />
      <div className="flex gap-2">
        <Button type="submit">保存面板</Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void db.characters.delete(character.id)}
        >
          删除人物
        </Button>
      </div>
      {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}
    </form>
  )
}
