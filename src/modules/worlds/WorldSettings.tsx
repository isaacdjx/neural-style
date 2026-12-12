import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { AreaField } from '@/components/TextField'
import { useCurrentWorld } from '@/hooks/useWorldData'
import { useObjectUrl } from '@/hooks/useObjectUrl'
import { writeClipboard } from '@/lib/clipboard'
import { db, type World } from '@/lib/db'
import { compressImageFile } from '@/lib/images'

import { SettingExchange } from '@/modules/protocol/SettingExchange'

import { WorldMetaFields } from './WorldMetaFields'
import { applyDraft, draftFromWorld, type WorldDraft } from './worldDraft'

function SettingsForm({ world }: { world: World }) {
  const [draft, setDraft] = useState<WorldDraft>(() => draftFromWorld(world))
  const [imagePrompt, setImagePrompt] = useState(world.imagePrompt ?? '')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const backgroundUrl = useObjectUrl(world.background)

  useEffect(() => {
    setDraft(draftFromWorld(world))
    setImagePrompt(world.imagePrompt ?? '')
  }, [world.id, world.updatedAt])

  async function save() {
    if (!draft.name.trim()) {
      setError('请填写名称')
      setMessage(null)
      return
    }
    const latest = (await db.worlds.get(world.id)) ?? world
    await db.worlds.put({ ...applyDraft(latest, draft), imagePrompt })
    setError(null)
    setMessage('已保存')
  }

  async function copyPrompt() {
    const text = imagePrompt.trim()
    if (!text) return
    const copied = await writeClipboard(text)
    setMessage(copied ? '已复制生图 Prompt' : '复制失败，请手动选择文本')
  }

  async function onImage(file: File | undefined) {
    if (!file) return
    const background = await compressImageFile(file)
    const latest = (await db.worlds.get(world.id)) ?? world
    await db.worlds.put({ ...latest, background, imagePrompt: latest.imagePrompt ?? '', updatedAt: Date.now() })
    setMessage('已上传背景图')
  }

  async function removeImage() {
    const latest = (await db.worlds.get(world.id)) ?? world
    const next = { ...latest, imagePrompt: latest.imagePrompt ?? '', updatedAt: Date.now() }
    delete next.background
    await db.worlds.put(next)
    setMessage('已移除背景图')
  }

  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <div>
        <h2 className="text-sm font-semibold">小世界元设定</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          元设定可以写成完整的世界圣经。可以导出给外部大模型，再把回复导入回来。背景图在外部生成后上传。
        </p>
      </div>
      <SettingExchange scope="world" />
      {backgroundUrl ? (
        <img src={backgroundUrl} alt="" className="h-36 w-full rounded-md object-cover" />
      ) : (
        <p className="text-xs text-muted-foreground">还没有背景图</p>
      )}
      <label className="text-xs text-muted-foreground">
        {backgroundUrl ? '更换背景图' : '上传背景图'}
        <input
          type="file"
          accept="image/*"
          className="mt-1 block w-full text-xs"
          onChange={(event) => void onImage(event.target.files?.[0])}
        />
      </label>
      <AreaField
        label="背景生图 Prompt"
        rows={2}
        value={imagePrompt}
        onChange={(event) => setImagePrompt(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => void copyPrompt()}>
          复制生图 Prompt
        </Button>
        {backgroundUrl ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => void removeImage()}>
            移除背景图
          </Button>
        ) : null}
      </div>
      <WorldMetaFields draft={draft} onChange={setDraft} idPrefix="设定" />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}
      <Button type="submit">保存设定</Button>
    </form>
  )
}

export function WorldSettings() {
  const world = useCurrentWorld()
  if (world === undefined) return null
  if (!world) {
    return <p className="p-4 text-xs text-muted-foreground">先进入一个小世界。</p>
  }
  return <SettingsForm key={world.id} world={world} />
}
