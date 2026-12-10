import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { TagEditor } from '@/components/TagEditor'
import { AreaField, TextField } from '@/components/TextField'
import { usePlaces } from '@/hooks/useWorldData'
import { useObjectUrl } from '@/hooks/useObjectUrl'
import { writeClipboard } from '@/lib/clipboard'
import { db, type Place } from '@/lib/db'
import { createId } from '@/lib/ids'
import { compressImageFile } from '@/lib/images'
import { useWorkspace } from '@/stores/workspace'

function PlaceEditor({ place }: { place: Place }) {
  const [name, setName] = useState(place.name)
  const [description, setDescription] = useState(place.description)
  const [imagePrompt, setImagePrompt] = useState(place.imagePrompt)
  const [clues, setClues] = useState(place.clues)
  const [message, setMessage] = useState<string | null>(null)
  const imageUrl = useObjectUrl(place.image)

  async function save() {
    await db.places.put({
      ...place,
      name: name.trim() || place.name,
      description,
      imagePrompt,
      clues,
      updatedAt: Date.now(),
    })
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
    const image = await compressImageFile(file)
    await db.places.put({ ...place, image, updatedAt: Date.now() })
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      {imageUrl ? <img src={imageUrl} alt="" className="h-28 w-full rounded-md object-cover" /> : null}
      <label className="text-xs text-muted-foreground">
        设定图
        <input
          type="file"
          accept="image/*"
          className="mt-1 block w-full text-xs"
          onChange={(event) => void onImage(event.target.files?.[0])}
        />
      </label>
      <TextField label="地点名称" value={name} onChange={(event) => setName(event.target.value)} />
      <AreaField label="环境描写" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
      <AreaField label="生图 Prompt" rows={2} value={imagePrompt} onChange={(event) => setImagePrompt(event.target.value)} />
      <TagEditor label="线索" values={clues} onChange={setClues} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm">
          保存地点
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => void copyPrompt()}>
          复制生图 Prompt
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => void db.places.delete(place.id)}>
          删除
        </Button>
      </div>
      {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}
    </form>
  )
}

export function MapPanel() {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const places = usePlaces(worldId) ?? []
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = places.find((place) => place.id === selectedId) ?? places[0] ?? null

  async function createPlace() {
    if (!worldId) return
    const id = createId('map')
    await db.places.add({
      id,
      worldId,
      name: '新地点',
      description: '',
      clues: [],
      imagePrompt: '',
      updatedAt: Date.now(),
    })
    setSelectedId(id)
  }

  return (
    <section className="flex flex-col gap-3 p-4" aria-labelledby="map-panel-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="map-panel-title" className="text-sm font-semibold">
          地图与设定图
        </h2>
        <Button size="sm" variant="outline" onClick={() => void createPlace()} disabled={!worldId}>
          新建
        </Button>
      </div>
      {places.length === 0 ? <p className="text-xs text-muted-foreground">还没有地点。</p> : null}
      <ul className="flex flex-col gap-1">
        {places.map((place) => (
          <li key={place.id}>
            <button
              type="button"
              className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${
                place.id === selected?.id ? 'bg-secondary' : 'hover:bg-accent'
              }`}
              onClick={() => setSelectedId(place.id)}
            >
              {place.name}
            </button>
          </li>
        ))}
      </ul>
      {selected ? <PlaceEditor key={`${selected.id}:${selected.updatedAt}`} place={selected} /> : null}
    </section>
  )
}

export function ClueList() {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const places = usePlaces(worldId) ?? []
  const rows = places.flatMap((place) => place.clues.map((clue) => ({ place, clue })))

  async function removeClue(placeId: string, clue: string) {
    const place = await db.places.get(placeId)
    if (!place) return
    await db.places.put({
      ...place,
      clues: place.clues.filter((item) => item !== clue),
      updatedAt: Date.now(),
    })
  }

  return (
    <section className="flex flex-col gap-3 p-4" aria-labelledby="clue-list-title">
      <h2 id="clue-list-title" className="text-sm font-semibold">
        线索库
      </h2>
      {rows.length === 0 ? <p className="text-xs text-muted-foreground">地点上还没有线索。</p> : null}
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <li key={`${row.place.id}-${row.clue}`} className="flex items-start justify-between gap-2 text-sm">
            <span>
              <span className="text-muted-foreground">{row.place.name} · </span>
              {row.clue}
            </span>
            <button type="button" className="text-xs text-muted-foreground" onClick={() => void removeClue(row.place.id, row.clue)}>
              删除
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
