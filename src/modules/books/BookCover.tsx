import { type Book } from '@/lib/db'

const COVERS = [
  { from: '#7a3142', to: '#2c1218', ink: '#f8ead8' },
  { from: '#1f4660', to: '#0d1c28', ink: '#e8f2f8' },
  { from: '#3f4e28', to: '#1a2110', ink: '#f4f1e4' },
  { from: '#6a4520', to: '#2a1a0c', ink: '#f8ecd8' },
  { from: '#3d3260', to: '#161226', ink: '#f0eaf8' },
  { from: '#1c4e48', to: '#0c2422', ink: '#e7f6f3' },
]

function coverStyle(id: string) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return COVERS[hash % COVERS.length] ?? COVERS[0]
}

export function BookCover({
  book,
  count,
  size,
}: {
  book: Book
  count?: number
  size: 'shelf' | 'mini'
}) {
  const cover = coverStyle(book.id)
  const premise = book.premise.trim()

  if (size === 'mini') {
    return (
      <div
        className="relative h-28 w-[4.5rem] shrink-0 overflow-hidden rounded-r-md rounded-l-sm shadow-md"
        style={{ background: `linear-gradient(160deg, ${cover.from}, ${cover.to})`, color: cover.ink }}
        aria-hidden
      >
        <span className="absolute inset-y-0 left-0 w-1.5 bg-black/30" />
        <span className="font-book absolute inset-0 flex items-center px-3 text-xs leading-snug">{book.name}</span>
      </div>
    )
  }

  return (
    <span
      className="relative flex aspect-[3/4] w-full flex-col overflow-hidden rounded-r-lg rounded-l-md p-4 text-left shadow-md"
      style={{ background: `linear-gradient(165deg, ${cover.from}, ${cover.to})`, color: cover.ink }}
    >
      <span className="absolute inset-y-0 left-0 w-2 bg-black/25" />
      <span className="font-book relative line-clamp-3 text-lg leading-snug sm:text-xl">{book.name}</span>
      <span className="relative mt-3 line-clamp-4 flex-1 text-xs leading-relaxed opacity-80">
        {premise || '元设定待写'}
      </span>
      {count !== undefined ? <span className="relative mt-3 text-[11px] tracking-wide opacity-70">{count} 个小世界</span> : null}
    </span>
  )
}
