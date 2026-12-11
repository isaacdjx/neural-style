import { useState } from 'react'

import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import { AreaField, TextField } from '@/components/TextField'
import { useBookCharacters, useCurrentBook, useWorldsByBook } from '@/hooks/useWorldData'
import { db, type Book, type Character, type World } from '@/lib/db'
import { createId } from '@/lib/ids'
import { enterCharacters, isInWorld, removeCharacterFromWorld } from '@/lib/library'
import { useWorkspace } from '@/stores/workspace'

import { WorldMetaFields } from '@/modules/worlds/WorldMetaFields'
import {
  applyDraft,
  draftFromWorld,
  emptyWorldDraft,
  rulesFromDraft,
  statsFromDraft,
  type WorldDraft,
} from '@/modules/worlds/worldDraft'

function BookEditor({ book }: { book: Book }) {
  const [name, setName] = useState(book.name)
  const [premise, setPremise] = useState(book.premise)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('请填写书名')
      return
    }
    await db.books.put({ ...book, name: trimmed, premise: premise.trim(), updatedAt: Date.now() })
    setError(null)
    setMessage('已保存')
  }

  return (
    <form
      className="flex flex-col gap-2 rounded-lg border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <h2 className="text-sm font-semibold">大世界元设定</h2>
      <TextField label="书名" value={name} onChange={(event) => setName(event.target.value)} />
      <AreaField
        label="大世界元设定"
        rows={6}
        value={premise}
        placeholder="时代、力量、禁忌，以及所有小世界都要遵守的事实"
        onChange={(event) => setPremise(event.target.value)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {message ? <p className="text-xs text-muted-foreground">{message}</p> : null}
      <Button type="submit">保存书籍</Button>
    </form>
  )
}

function WorldMetaEditor({ world, onClose }: { world: World; onClose: () => void }) {
  const [draft, setDraft] = useState<WorldDraft>(() => draftFromWorld(world))
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (!draft.name.trim()) {
      setError('请填写小世界名称')
      return
    }
    const latest = (await db.worlds.get(world.id)) ?? world
    await db.worlds.put(applyDraft(latest, draft))
    onClose()
  }

  return (
    <form
      className="mt-3 flex flex-col gap-2 border-t pt-3"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <p className="text-xs font-medium">编辑小世界元设定</p>
      <WorldMetaFields draft={draft} onChange={setDraft} idPrefix={`编辑-${world.id}`} />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          保存元设定
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onClose}>
          取消
        </Button>
      </div>
    </form>
  )
}

function CreateWorldForm({ bookId }: { bookId: string }) {
  const [draft, setDraft] = useState<WorldDraft>(emptyWorldDraft)
  const [error, setError] = useState<string | null>(null)

  async function createWorld() {
    const name = draft.name.trim()
    if (!name) {
      setError('请填写小世界名称')
      return
    }
    const world: World = {
      id: createId('world'),
      bookId,
      name,
      summary: draft.summary.trim(),
      stage: draft.stage.trim(),
      goal: draft.goal.trim(),
      rules: rulesFromDraft(draft.rulesText, []),
      globalStats: statsFromDraft(draft.stats),
      updatedAt: Date.now(),
    }
    await db.worlds.put(world)
    setDraft(emptyWorldDraft())
    setError(null)
  }

  return (
    <form
      className="flex flex-col gap-2 rounded-lg border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault()
        void createWorld()
      }}
    >
      <div>
        <p className="text-sm font-medium">建立小世界</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          先填写这个小世界的元设定，再创建。创建之后从列表进入，才能在里面改剧情和地图。
        </p>
      </div>
      <WorldMetaFields draft={draft} onChange={setDraft} idPrefix="新建" />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <Button type="submit">创建世界</Button>
    </form>
  )
}

function CharacterRoster({ bookId, worlds }: { bookId: string; worlds: World[] }) {
  const characters = useBookCharacters(bookId) ?? []
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [targetWorldId, setTargetWorldId] = useState(worlds[0]?.id ?? '')
  const [notice, setNotice] = useState<string | null>(null)

  const target = targetWorldId || worlds[0]?.id || ''

  async function createCharacter() {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('请填写人物姓名')
      return
    }
    const character: Character = {
      id: createId('char'),
      bookId,
      worldId: '',
      enteredWorldIds: [],
      name: trimmed,
      bio: bio.trim(),
      panel: {},
      items: [],
      skills: [],
      imagePrompt: '',
      updatedAt: Date.now(),
    }
    await db.characters.add(character)
    setName('')
    setBio('')
    setError(null)
  }

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  async function send() {
    if (!target) {
      setNotice('先建立小世界，再选择人物进入')
      return
    }
    if (selected.length === 0) {
      setNotice('先勾选要进入的人物')
      return
    }
    await enterCharacters(selected, target)
    const worldName = worlds.find((world) => world.id === target)?.name ?? '这个世界'
    setNotice(`已进入「${worldName}」`)
    setSelected([])
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-sm font-semibold">人物</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          人物属于这本书。勾选之后，可以选择他们进入某个小世界。进入世界之后，人物面板和剧情会带上他们。
        </p>
      </div>

      {characters.length === 0 ? (
        <EmptyState title="还没有人物" hint="先在这本书里建人物，再选择他们进入某个小世界。" />
      ) : (
        <ul className="flex flex-col gap-2">
          {characters.map((character) => {
            const entered = worlds.filter((world) => isInWorld(character, world.id))
            return (
              <li key={character.id} className="rounded-lg border bg-card px-3 py-2">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={selected.includes(character.id)}
                    onChange={() => toggle(character.id)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{character.name}</span>
                    {character.bio ? (
                      <span className="mt-0.5 block text-xs text-muted-foreground">{character.bio}</span>
                    ) : null}
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {entered.length > 0 ? `已进入：${entered.map((world) => world.name).join('、')}` : '尚未进入任何世界'}
                    </span>
                  </span>
                </label>
                {entered.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {entered.map((world) => (
                      <Button
                        key={world.id}
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void removeCharacterFromWorld(character.id, world.id)}
                      >
                        离开「{world.name}」
                      </Button>
                    ))}
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-col gap-2 rounded-lg border bg-card p-4">
        <p className="text-xs font-medium">选择人物进入世界</p>
        {worlds.length === 0 ? (
          <p className="text-xs text-muted-foreground">先建立小世界，再选择人物进入。</p>
        ) : (
          <>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              目标小世界
              <select
                aria-label="目标小世界"
                value={target}
                onChange={(event) => setTargetWorldId(event.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground"
              >
                {worlds.map((world) => (
                  <option key={world.id} value={world.id}>
                    {world.name}
                  </option>
                ))}
              </select>
            </label>
            <Button type="button" onClick={() => void send()} disabled={characters.length === 0}>
              让所选人物进入
            </Button>
          </>
        )}
        {notice ? <p className="text-xs text-muted-foreground">{notice}</p> : null}
      </div>

      <form
        className="flex flex-col gap-2 rounded-lg border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault()
          void createCharacter()
        }}
      >
        <p className="text-xs font-medium">在这本书里新建人物</p>
        <TextField label="姓名" value={name} onChange={(event) => setName(event.target.value)} />
        <AreaField label="小传" rows={2} value={bio} onChange={(event) => setBio(event.target.value)} />
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
        <Button type="submit">新建人物</Button>
      </form>
    </div>
  )
}

export function BookDetail() {
  const book = useCurrentBook()
  const worlds = useWorldsByBook(book?.id ?? null) ?? []
  const characters = useBookCharacters(book?.id ?? null) ?? []
  const enterWorld = useWorkspace((state) => state.enterWorld)
  const [editingId, setEditingId] = useState<string | null>(null)

  if (book === undefined) return null
  if (!book) {
    return <p className="p-6 text-sm text-muted-foreground">这本书不在本地库里。</p>
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6" aria-labelledby="book-detail-title">
      <div>
        <h1 id="book-detail-title" className="text-lg font-semibold">
          {book.name}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          先改大世界的元设定，再建立小世界。一个个小世界可以进入，进去之后才编辑剧情、地图和设定。
        </p>
      </div>

      <BookEditor key={book.id} book={book} />

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">小世界</h2>
        {worlds.length === 0 ? (
          <EmptyState title="还没有小世界" hint="填写下面的元设定并创建世界。创建之后点「进入」。" />
        ) : (
          <ul className="flex flex-col gap-2">
            {worlds.map((world) => {
              const enteredCount = characters.filter((character) => isInWorld(character, world.id)).length
              return (
                <li key={world.id} className="rounded-lg border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{world.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {world.stage || '阶段待定'} · {world.goal || '目标待定'}
                      </p>
                    </div>
                    <Button size="sm" onClick={() => enterWorld(world.id, book.id)}>
                      进入
                    </Button>
                  </div>
                  {world.summary ? (
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{world.summary}</p>
                  ) : null}
                  <p className="mt-2 text-xs text-muted-foreground">{enteredCount} 位人物已进入</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="mt-1 px-0"
                    onClick={() => setEditingId((current) => (current === world.id ? null : world.id))}
                  >
                    {editingId === world.id ? '收起元设定' : '编辑元设定'}
                  </Button>
                  {editingId === world.id ? (
                    <WorldMetaEditor world={world} onClose={() => setEditingId(null)} />
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
        <CreateWorldForm bookId={book.id} />
      </div>

      <CharacterRoster bookId={book.id} worlds={worlds} />
    </section>
  )
}
