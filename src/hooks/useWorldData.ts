import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'

import { db } from '@/lib/db'
import { charactersInWorld, ensureLibrary } from '@/lib/library'
import { useWorkspace } from '@/stores/workspace'

export function useBooks() {
  return useLiveQuery(() => db.books.orderBy('updatedAt').reverse().toArray())
}

export function useWorlds() {
  return useLiveQuery(() => db.worlds.toArray())
}

export function useCurrentBook() {
  const currentBookId = useWorkspace((state) => state.currentBookId)
  return useLiveQuery(async () => {
    if (!currentBookId) return null
    return (await db.books.get(currentBookId)) ?? null
  }, [currentBookId])
}

export function useWorldsByBook(bookId: string | null) {
  return useLiveQuery(async () => {
    if (!bookId) return []
    const worlds = await db.worlds.where('bookId').equals(bookId).toArray()
    return worlds.sort((a, b) => b.updatedAt - a.updatedAt)
  }, [bookId])
}

export function useCurrentWorld() {
  const currentWorldId = useWorkspace((state) => state.currentWorldId)
  return useLiveQuery(async () => {
    if (!currentWorldId) return null
    return (await db.worlds.get(currentWorldId)) ?? null
  }, [currentWorldId])
}

export function useBookCharacters(bookId: string | null) {
  return useLiveQuery(async () => {
    if (!bookId) return []
    return db.characters.where('bookId').equals(bookId).sortBy('name')
  }, [bookId])
}

export function useCharacters(worldId: string | null) {
  return useLiveQuery(async () => {
    if (!worldId) return []
    return charactersInWorld(worldId)
  }, [worldId])
}

export function usePlaces(worldId: string | null) {
  return useLiveQuery(async () => {
    if (!worldId) return []
    return db.places.where('worldId').equals(worldId).sortBy('name')
  }, [worldId])
}

export function useStoryNodes(worldId: string | null) {
  return useLiveQuery(async () => {
    if (!worldId) return []
    return db.storyNodes.where('worldId').equals(worldId).sortBy('sortOrder')
  }, [worldId])
}

/** 打开本地库，并把还没归书的旧副本收进一本书。 */
export function usePrepareLibrary() {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    void ensureLibrary()
      .then(() => {
        if (!cancelled) setState('ready')
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setState('error')
        setMessage(error instanceof Error ? error.message : '本地库没有打开')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { state, message }
}
