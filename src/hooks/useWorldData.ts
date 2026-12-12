import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'

import { db, getLibraryGeneration, onLibraryChange } from '@/lib/db'
import { charactersInWorld, ensureLibrary } from '@/lib/library'
import { restoreLibraryDirectory } from '@/lib/libraryFolder'
import { useWorkspace } from '@/stores/workspace'

function useLibraryGeneration(): number {
  const [generation, setGeneration] = useState(getLibraryGeneration)
  useEffect(() => onLibraryChange(() => setGeneration(getLibraryGeneration())), [])
  return generation
}

export function useBooks() {
  const generation = useLibraryGeneration()
  return useLiveQuery(() => db.books.orderBy('updatedAt').reverse().toArray(), [generation])
}

export function useWorlds() {
  const generation = useLibraryGeneration()
  return useLiveQuery(() => db.worlds.toArray(), [generation])
}

export function useCurrentBook() {
  const generation = useLibraryGeneration()
  const currentBookId = useWorkspace((state) => state.currentBookId)
  return useLiveQuery(async () => {
    if (!currentBookId) return null
    return (await db.books.get(currentBookId)) ?? null
  }, [currentBookId, generation])
}

export function useWorldsByBook(bookId: string | null) {
  const generation = useLibraryGeneration()
  return useLiveQuery(async () => {
    if (!bookId) return []
    const worlds = await db.worlds.where('bookId').equals(bookId).toArray()
    return worlds.sort((a, b) => b.updatedAt - a.updatedAt)
  }, [bookId, generation])
}

export function useCurrentWorld() {
  const generation = useLibraryGeneration()
  const currentWorldId = useWorkspace((state) => state.currentWorldId)
  return useLiveQuery(async () => {
    if (!currentWorldId) return null
    return (await db.worlds.get(currentWorldId)) ?? null
  }, [currentWorldId, generation])
}

export function useBookCharacters(bookId: string | null) {
  const generation = useLibraryGeneration()
  return useLiveQuery(async () => {
    if (!bookId) return []
    return db.characters.where('bookId').equals(bookId).sortBy('name')
  }, [bookId, generation])
}

export function useCharacters(worldId: string | null) {
  const generation = useLibraryGeneration()
  return useLiveQuery(async () => {
    if (!worldId) return []
    return charactersInWorld(worldId)
  }, [worldId, generation])
}

export function usePlaces(worldId: string | null) {
  const generation = useLibraryGeneration()
  return useLiveQuery(async () => {
    if (!worldId) return []
    return db.places.where('worldId').equals(worldId).sortBy('name')
  }, [worldId, generation])
}

export function useStoryNodes(worldId: string | null) {
  const generation = useLibraryGeneration()
  return useLiveQuery(async () => {
    if (!worldId) return []
    return db.storyNodes.where('worldId').equals(worldId).sortBy('sortOrder')
  }, [worldId, generation])
}

/** 进入小世界后，已在这个世界里的人物默认带进导出。用户取消勾选后不会被重新勾上。 */
export function useDefaultExportCharacters() {
  const worldId = useWorkspace((state) => state.currentWorldId)
  const characters = useCharacters(worldId)
  const setSelectedCharacterIds = useWorkspace((state) => state.setSelectedCharacterIds)
  const seenWorld = useRef<string | null>(null)
  const known = useRef(new Set<string>())

  useEffect(() => {
    if (!worldId) {
      seenWorld.current = null
      return
    }
    if (characters === undefined) return
    if (seenWorld.current !== worldId) {
      seenWorld.current = worldId
      known.current = new Set(characters.map((character) => character.id))
      setSelectedCharacterIds(characters.map((character) => character.id))
      return
    }
    const newcomers = characters.filter((character) => !known.current.has(character.id))
    if (newcomers.length === 0) return
    for (const character of newcomers) known.current.add(character.id)
    const current = useWorkspace.getState().selectedCharacterIds
    setSelectedCharacterIds([...current, ...newcomers.map((character) => character.id)])
  }, [worldId, characters, setSelectedCharacterIds])
}

/** 打开本地库，并把还没归书的旧副本收进一本书。 */
export function usePrepareLibrary() {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    void ensureLibrary()
      .then(() => restoreLibraryDirectory())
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
