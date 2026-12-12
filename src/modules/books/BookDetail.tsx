import { useEffect, useRef, useState, type ChangeEvent } from 'react'

import { CharacterEditor } from '@/components/CharacterEditor'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ReadingText } from '@/components/ReadingText'
import { AreaField, TextField } from '@/components/TextField'
import { useBookCharacters, useCurrentBook, useWorldsByBook } from '@/hooks/useWorldData'
import { db, type Book, type Character, type World, type WorldRule } from '@/lib/db'
import { createId } from '@/lib/ids'
import { enterCharacters, isInWorld, removeCharacterFromWorld } from '@/lib/library'
import { WorldMetaFields } from '@/modules/worlds/WorldMetaFields'
import {
  applyDraft,
  draftFromWorld,
  emptyWorldDraft,
  rulesFromDraft,
  statsFromDraft,
  type WorldDraft,
} from '@/modules/worlds/worldDraft'
import { SettingExchange } from '@/modules/protocol/SettingExchange'
import { useWorkspace } from '@/stores/workspace'

import { BookCover } from './BookCover'

const RULE_STATUS = { open: '未触发', triggered: '已触发', solved: '已破解' } as const
const RULE_ORDER = ['open', 'triggered', 'solved'] as const

function fitRuleText(area: HTMLTextAreaElement) {
  area.style.height = 'auto'
  area.style.height = `${area.scrollHeight}px`
}

function RuleText({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const areaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (areaRef.current) fitRuleText(areaRef.current)
  }, [value])

  return (
    <textarea
      ref={areaRef}
      aria-label={label}
      value={value}
      rows={1}
      placeholder="一条规则"
      onChange={(event: ChangeEvent<HTMLTextAreaElement>) => {
        fitRuleText(event.target)
        onChange(event.target.value)
      }}
      className="w-full resize-none overflow-hidden bg-transparent p-0 text-sm leading-7 text-foreground placeholder:text-muted-foreground focus:outline-none"
    />
  )
}

function BookRules({ book }: { book: Book }) {
  const [rules, setRules] = useState<WorldRule[]>(() => book.rules ?? [])
  const writes = useRef(Promise.resolve())
  const incoming = JSON.stringify(book.rules ?? [])
  useEffect(() => {
    setRules(book.rules ?? [])
  }, [incoming, book.rules])

  function commit(recipe: (current: WorldRule[]) => WorldRule[]) {
    setRules((current) => {
      const next = recipe(current)
      writes.current = writes.current.then(async () => {
        const latest = (await db.books.get(book.id)) ?? book
        await db.books.put({ ...latest, rules: next, updatedAt: Date.now() })
      })
      return next
    })
  }

  function move(index: number, direction: -1 | 1) {
    commit((current) => {
      const target = index + direction
      if (target < 0 || target >= current.length) return current
      const next = [...current]
      const [item] = next.splice(index, 1)
      if (!item) return current
      next.splice(target, 0, item)
      return next
    })
  }

  return (
    <section aria-labelledby="book-rules-title" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 id="book-rules-title" className="text-sm font-semibold">
          原设定规则
        </h2>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => commit((current) => [...current, { id: createId('rule'), text: '', status: 'open' }])}
        >
          添加规则
        </Button>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        从大世界元设定里拆出来单独维护。添加或修改规则不会改写上面的原文。
      </p>
      {rules.length === 0 ? (
        <p className="text-xs text-muted-foreground">还没有单条规则。</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rules.map((rule, index) => (
            <li key={rule.id} className="border-l-2 border-primary/40 py-1 pl-3">
              <RuleText
                label={`规则 ${index + 1}`}
                value={rule.text}
                onChange={(text) =>
                  commit((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, text } : item)))
                }
              />
              <div className="mt-1 flex items-center justify-end gap-3 text-[11px] text-muted-foreground">
                <button
                  type="button"
                  className="hover:text-foreground"
                  onClick={() => {
                    const status = RULE_ORDER[(RULE_ORDER.indexOf(rule.status) + 1) % RULE_ORDER.length] ?? 'open'
                    commit((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, status } : item)))
                  }}
                >
                  {RULE_STATUS[rule.status]}
                </button>
                <button type="button" className="hover:text-foreground disabled:opacity-30" disabled={index === 0} onClick={() => move(index, -1)}>
                  上移
                </button>
                <button
                  type="button"
                  className="hover:text-foreground disabled:opacity-30"
                  disabled={index === rules.length - 1}
                  onClick={() => move(index, 1)}
                >
                  下移
                </button>
                <button
                  type="button"
                  className="hover:text-foreground"
                  onClick={() => commit((current) => current.filter((item) => item.id !== rule.id))}
                >
                  删除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function BookMetaDialog({ book, open, onOpenChange }: { book: Book; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [name, setName] = useState(book.name)
  const [premise, setPremise] = useState(book.premise)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('请填写书名')
      return
    }
    const latest = (await db.books.get(book.id)) ?? book
    await db.books.put({ ...latest, name: trimmed, premise: premise.trim(), updatedAt: Date.now() })
    setError(null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(40rem,calc(100%-1.5rem))]">
        <DialogTitle>大世界元设定</DialogTitle>
        <DialogDescription className="sr-only">修改书名和大世界元设定</DialogDescription>
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <TextField label="书名" value={name} autoFocus onChange={(event) => setName(event.target.value)} />
          <AreaField
            label="大世界元设定"
            rows={16}
            value={premise}
            placeholder="按章节写完整的大世界设定。分段和换行会保留。"
            onChange={(event) => setPremise(event.target.value)}
          />
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2 pt-1">
            <DialogClose asChild>
              <Button variant="outline">取消</Button>
            </DialogClose>
            <Button type="submit">保存</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function WorldDraftDialog({
  title,
  submitLabel,
  open,
  draft,
  onChange,
  onOpenChange,
  onSubmit,
  error,
  idPrefix,
}: {
  title: string
  submitLabel: string
  open: boolean
  draft: WorldDraft
  onChange: (draft: WorldDraft) => void
  onOpenChange: (open: boolean) => void
  onSubmit: () => void
  error: string | null
  idPrefix: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(36rem,calc(100%-2rem))]">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="sr-only">填写小世界的名称、完整元设定、阶段、目标和规则</DialogDescription>
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <WorldMetaFields draft={draft} onChange={onChange} idPrefix={idPrefix} />
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2 pt-1">
            <DialogClose asChild>
              <Button variant="outline">取消</Button>
            </DialogClose>
            <Button type="submit">{submitLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function CreateCharacterDialog({
  bookId,
  open,
  onOpenChange,
}: {
  bookId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [error, setError] = useState<string | null>(null)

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
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null)
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogTitle>新建人物</DialogTitle>
        <DialogDescription className="sr-only">在这本书里新建人物</DialogDescription>
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            void createCharacter()
          }}
        >
          <TextField label="姓名" value={name} autoFocus onChange={(event) => setName(event.target.value)} />
          <AreaField label="小传" rows={3} value={bio} onChange={(event) => setBio(event.target.value)} />
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2 pt-1">
            <DialogClose asChild>
              <Button variant="outline">取消</Button>
            </DialogClose>
            <Button type="submit">创建</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EnterMenu({ character, worlds }: { character: Character; worlds: World[] }) {
  const [open, setOpen] = useState(false)
  const available = worlds.filter((world) => !isInWorld(character, world.id))

  if (worlds.length === 0) {
    return <span className="shrink-0 text-xs text-muted-foreground">尚无世界</span>
  }
  if (available.length === 0) {
    return <span className="shrink-0 text-xs text-muted-foreground">都已进入</span>
  }

  return (
    <div className="relative shrink-0">
      <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        进入
      </Button>
      {open ? (
        <>
          <button type="button" aria-label="关闭菜单" className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <ul className="absolute right-0 z-30 mt-1 min-w-36 rounded-lg border bg-popover p-1 shadow-lg">
            {available.map((world) => (
              <li key={world.id}>
                <button
                  type="button"
                  className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    setOpen(false)
                    void enterCharacters([character.id], world.id)
                  }}
                >
                  {world.name}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  )
}

function CharacterRoster({ bookId, worlds }: { bookId: string; worlds: World[] }) {
  const characters = useBookCharacters(bookId) ?? []
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = characters.find((character) => character.id === editingId) ?? null

  return (
    <section aria-labelledby="book-characters-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="book-characters-title" className="text-base font-semibold">
          人物
        </h2>
        <Button size="sm" variant="outline" onClick={() => setCreating(true)}>
          新建
        </Button>
      </div>
      {characters.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">还没有人物</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {characters.map((character) => {
            const entered = worlds.filter((world) => isInWorld(character, world.id))
            return (
              <li key={character.id} className="rounded-xl border bg-card px-3 py-3">
                <div className="flex items-start gap-3">
                  <span className="font-book flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm text-primary">
                    {character.name.slice(0, 1) || '人'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{character.name}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(character.id)}>
                      编辑
                    </Button>
                    <EnterMenu character={character} worlds={worlds} />
                  </div>
                </div>
                {character.bio ? (
                  <div className="mt-2 pl-12">
                    <ReadingText text={character.bio} compact expandLabel="展开介绍" />
                  </div>
                ) : null}
                {entered.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1 pl-12">
                    {entered.map((world) => (
                      <button
                        key={world.id}
                        type="button"
                        className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground hover:bg-accent"
                        onClick={() => void removeCharacterFromWorld(character.id, world.id)}
                      >
                        {world.name}
                        <span className="ml-1 text-muted-foreground" aria-hidden>
                          ×
                        </span>
                        <span className="sr-only">离开{world.name}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 pl-12 text-xs text-muted-foreground">尚未进入</p>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <CreateCharacterDialog bookId={bookId} open={creating} onOpenChange={setCreating} />
      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditingId(null) }}>
        <DialogContent className="w-[min(40rem,calc(100%-1.5rem))]">
          <DialogTitle>{editing?.name || '人物'}</DialogTitle>
          <DialogDescription className="sr-only">编辑人物设定、立绘和生图 Prompt。还没进入小世界也可以保存。</DialogDescription>
          {editing ? <CharacterEditor key={editing.id} character={editing} /> : null}
        </DialogContent>
      </Dialog>
    </section>
  )
}

export function BookDetail() {
  const book = useCurrentBook()
  const worlds = useWorldsByBook(book?.id ?? null) ?? []
  const characters = useBookCharacters(book?.id ?? null) ?? []
  const enterWorld = useWorkspace((state) => state.enterWorld)
  const [editingBook, setEditingBook] = useState(false)
  const [creatingWorld, setCreatingWorld] = useState(false)
  const [createDraft, setCreateDraft] = useState<WorldDraft>(emptyWorldDraft)
  const [createError, setCreateError] = useState<string | null>(null)
  const [editingWorld, setEditingWorld] = useState<World | null>(null)
  const [editDraft, setEditDraft] = useState<WorldDraft>(emptyWorldDraft)
  const [editError, setEditError] = useState<string | null>(null)

  if (book === undefined) return null
  if (!book) {
    return <p className="p-6 text-sm text-muted-foreground">这本书不在本地库里。</p>
  }

  async function createWorld() {
    if (!book) return
    const name = createDraft.name.trim()
    if (!name) {
      setCreateError('请填写小世界名称')
      return
    }
    const world: World = {
      id: createId('world'),
      bookId: book.id,
      name,
      summary: createDraft.summary.trim(),
      stage: createDraft.stage.trim(),
      goal: createDraft.goal.trim(),
      rules: rulesFromDraft(createDraft.rulesText, []),
      globalStats: statsFromDraft(createDraft.stats),
      imagePrompt: '',
      updatedAt: Date.now(),
    }
    await db.worlds.put(world)
    setCreateDraft(emptyWorldDraft())
    setCreateError(null)
    setCreatingWorld(false)
  }

  function openWorldEditor(world: World) {
    setEditDraft(draftFromWorld(world))
    setEditError(null)
    setEditingWorld(world)
  }

  async function saveWorld() {
    if (!editingWorld) return
    if (!editDraft.name.trim()) {
      setEditError('请填写小世界名称')
      return
    }
    const latest = (await db.worlds.get(editingWorld.id)) ?? editingWorld
    await db.worlds.put(applyDraft(latest, editDraft))
    setEditingWorld(null)
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
      <article className="grid gap-5 rounded-2xl border bg-card/80 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,0.85fr)]">
        <div className="flex min-w-0 gap-4">
          <BookCover book={book} size="mini" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] tracking-[0.18em] text-primary">大世界</p>
            <h1 className="font-book mt-1 text-2xl leading-tight">{book.name}</h1>
            <div className="mt-3">
              <ReadingText text={book.premise} empty="还没有大世界元设定。" />
            </div>
            <Button className="mt-4" size="sm" variant="outline" onClick={() => setEditingBook(true)}>
              编辑元设定
            </Button>
            <div className="mt-4">
              <SettingExchange scope="book" />
            </div>
          </div>
        </div>
        <BookRules key={book.id} book={book} />
      </article>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.85fr)]">
        <section aria-labelledby="small-worlds-title">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="small-worlds-title" className="text-base font-semibold">
              小世界
            </h2>
            <Button size="sm" onClick={() => setCreatingWorld(true)}>
              建立
            </Button>
          </div>
          {worlds.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">还没有小世界</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {worlds.map((world) => {
                const enteredCount = characters.filter((character) => isInWorld(character, world.id)).length
                return (
                  <li key={world.id} className="rounded-xl border bg-card p-3 sm:p-4">
                    <div className="flex items-start gap-3">
                      <span className="mt-1 h-8 w-1 shrink-0 rounded-full bg-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{world.name}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {world.stage || '阶段待定'} · {world.goal || '目标待定'}
                        </p>
                        {world.summary ? (
                          <div className="mt-2">
                            <ReadingText text={world.summary} compact expandLabel="展开元设定" />
                          </div>
                        ) : null}
                        <p className="mt-2 text-[11px] text-muted-foreground">{enteredCount} 位人物已进入</p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                        <Button size="sm" variant="ghost" onClick={() => openWorldEditor(world)}>
                          元设定
                        </Button>
                        <Button size="sm" onClick={() => enterWorld(world.id, book.id)}>
                          进入
                        </Button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <CharacterRoster bookId={book.id} worlds={worlds} />
      </div>

      {editingBook ? (
        <BookMetaDialog key={`${book.id}:${book.updatedAt}`} book={book} open={editingBook} onOpenChange={setEditingBook} />
      ) : null}
      <WorldDraftDialog
        title="建立小世界"
        submitLabel="创建世界"
        open={creatingWorld}
        draft={createDraft}
        onChange={setCreateDraft}
        error={createError}
        idPrefix="新建"
        onOpenChange={(open) => {
          setCreatingWorld(open)
          if (!open) setCreateError(null)
        }}
        onSubmit={() => void createWorld()}
      />
      <WorldDraftDialog
        title={editingWorld ? editingWorld.name : '小世界元设定'}
        submitLabel="保存"
        open={editingWorld !== null}
        draft={editDraft}
        onChange={setEditDraft}
        error={editError}
        idPrefix="编辑"
        onOpenChange={(open) => {
          if (!open) setEditingWorld(null)
        }}
        onSubmit={() => void saveWorld()}
      />
    </div>
  )
}
