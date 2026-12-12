import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { AreaField, TextField } from '@/components/TextField'
import { useBooks, useWorlds } from '@/hooks/useWorldData'
import { db, type Book } from '@/lib/db'
import { createId } from '@/lib/ids'
import { deleteAllBooks, deleteBook } from '@/lib/library'
import { useWorkspace } from '@/stores/workspace'

import { BookCover } from './BookCover'

function CreateBookDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const openBook = useWorkspace((state) => state.openBook)
  const [name, setName] = useState('')
  const [premise, setPremise] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function createBook() {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('请填写书名')
      return
    }
    const book: Book = {
      id: createId('book'),
      name: trimmed,
      premise: premise.trim(),
      updatedAt: Date.now(),
    }
    await db.books.put(book)
    setName('')
    setPremise('')
    setError(null)
    onOpenChange(false)
    openBook(book.id)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null)
        onOpenChange(next)
      }}
    >
      <DialogContent className="w-[min(40rem,calc(100%-1.5rem))]">
        <DialogTitle>新建书籍</DialogTitle>
        <DialogDescription className="sr-only">填写书名和大世界元设定</DialogDescription>
        <form
          className="mt-4 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            void createBook()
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
            <Button type="submit">创建</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ConfirmDeleteDialog({
  title,
  description,
  confirmLabel,
  pending,
  onCancel,
  onConfirm,
}: {
  title: string
  description: string
  confirmLabel: string
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog
      open={pending}
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
    >
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>
            取消
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function BookShelf() {
  const books = useBooks()
  const worlds = useWorlds()
  const openBook = useWorkspace((state) => state.openBook)
  const showBooks = useWorkspace((state) => state.showBooks)
  const currentBookId = useWorkspace((state) => state.currentBookId)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<Book | null>(null)
  const [clearing, setClearing] = useState(false)

  async function confirmDelete() {
    if (!deleting) return
    const id = deleting.id
    setDeleting(null)
    await deleteBook(id)
    if (currentBookId === id) showBooks()
  }

  async function confirmClear() {
    setClearing(false)
    await deleteAllBooks()
    showBooks()
  }

  if (!books) return null

  return (
    <div className="relative min-h-full">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,oklch(0.8_0.13_78/0.18),transparent_68%)]" />
      <div className="relative mx-auto flex min-h-full w-full max-w-5xl flex-col px-4 py-6 sm:px-8 sm:py-8">
        <div className="flex items-end justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">书籍</h1>
          <div className="flex gap-2">
            {books.length > 0 ? (
              <Button variant="outline" onClick={() => setClearing(true)}>
                清空
              </Button>
            ) : null}
            <Button onClick={() => setCreating(true)}>新建书籍</Button>
          </div>
        </div>

        {books.length === 0 ? (
          <div className="relative flex flex-1 flex-col items-center justify-center gap-4 py-20 text-center">
            <div className="h-40 w-28 rounded-r-lg rounded-l-md border border-dashed border-primary/40 bg-card/40" />
            <p className="text-sm text-muted-foreground">还没有书籍</p>
            <Button onClick={() => setCreating(true)}>新建第一本书</Button>
          </div>
        ) : (
          <ul className="relative mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {books.map((book) => {
              const count = (worlds ?? []).filter((world) => world.bookId === book.id).length
              return (
                <li key={book.id} className="relative">
                  <button
                    type="button"
                    onClick={() => openBook(book.id)}
                    className="block w-full rounded-lg transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`${book.name}，${count} 个小世界`}
                  >
                    <BookCover book={book} count={worlds ? count : undefined} size="shelf" />
                  </button>
                  <button
                    type="button"
                    className="absolute right-1.5 top-1.5 z-10 rounded-md bg-background/85 px-1.5 py-0.5 text-[11px] text-foreground shadow-sm"
                    aria-label={`删除${book.name}`}
                    onClick={() => setDeleting(book)}
                  >
                    删除
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <CreateBookDialog open={creating} onOpenChange={setCreating} />
        <ConfirmDeleteDialog
          title={deleting ? `删除「${deleting.name}」` : '删除书籍'}
          description="会同时删掉这本书里的小世界、人物、地点、剧情和图片。确认后不能撤销。"
          confirmLabel="删除"
          pending={deleting !== null}
          onCancel={() => setDeleting(null)}
          onConfirm={() => void confirmDelete()}
        />
        <ConfirmDeleteDialog
          title="清空书架"
          description="会删掉全部书籍，以及每本书里的小世界、人物、地点、剧情和图片。确认后不能撤销。"
          confirmLabel="清空"
          pending={clearing}
          onCancel={() => setClearing(false)}
          onConfirm={() => void confirmClear()}
        />
      </div>
    </div>
  )
}
