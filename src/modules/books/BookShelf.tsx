import { useState } from 'react'

import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import { AreaField, TextField } from '@/components/TextField'
import { useBooks, useWorlds } from '@/hooks/useWorldData'
import { db, type Book } from '@/lib/db'
import { createId } from '@/lib/ids'
import { useWorkspace } from '@/stores/workspace'

export function BookShelf() {
  const books = useBooks()
  const worlds = useWorlds()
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
    openBook(book.id)
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6" aria-labelledby="book-shelf-title">
      <div>
        <h1 id="book-shelf-title" className="text-lg font-semibold">
          书籍
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          一本书是一套大世界的元设定。先写下这本书，再在书里建立小世界。进入某个小世界之后，才能编辑那里的剧情、地图和设定。
        </p>
      </div>

      {books && books.length === 0 ? (
        <EmptyState title="还没有书籍" hint="先写下大世界的元设定，再在这本书里建立小世界。" />
      ) : (
        <ul className="flex flex-col gap-2">
          {(books ?? []).map((book) => {
            const count = (worlds ?? []).filter((world) => world.bookId === book.id).length
            return (
              <li key={book.id}>
                <button
                  type="button"
                  onClick={() => openBook(book.id)}
                  className="flex w-full flex-col gap-1 rounded-lg border bg-card px-4 py-3 text-left hover:bg-accent"
                >
                  <span className="text-sm font-medium">{book.name}</span>
                  <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {book.premise || '还没有写下大世界元设定'}
                  </span>
                  <span className="text-xs text-muted-foreground">{count} 个小世界</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <form
        className="flex flex-col gap-2 rounded-lg border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault()
          void createBook()
        }}
      >
        <p className="text-sm font-medium">新建书籍</p>
        <TextField label="书名" value={name} onChange={(event) => setName(event.target.value)} />
        <AreaField
          label="大世界元设定"
          rows={5}
          value={premise}
          placeholder="时代、力量、禁忌，以及所有小世界都要遵守的事实"
          onChange={(event) => setPremise(event.target.value)}
        />
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
        <Button type="submit">创建书籍</Button>
      </form>
    </section>
  )
}
