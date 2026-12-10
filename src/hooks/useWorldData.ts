import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'

import { db } from '@/lib/db'
import { useWorkspace } from '@/stores/workspace'

export function useWorlds() {
  return useLiveQuery(() => db.worlds.orderBy('updatedAt').reverse().toArray())
}

export function useCurrentWorld() {
  const currentWorldId = useWorkspace((state) => state.currentWorldId)
  return useLiveQuery(async () => {
    if (!currentWorldId) return null
    return (await db.worlds.get(currentWorldId)) ?? null
  }, [currentWorldId])
}

export function useCharacters(worldId: string | null) {
  return useLiveQuery(async () => {
    if (!worldId) return []
    return db.characters.where('worldId').equals(worldId).sortBy('name')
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

/** 库加载完成后，若当前 id 失效，切到最近更新的副本。 */
export function useEnsureCurrentWorld() {
  const worlds = useWorlds()
  const currentWorldId = useWorkspace((state) => state.currentWorldId)
  const setCurrentWorldId = useWorkspace((state) => state.setCurrentWorldId)

  useEffect(() => {
    if (!worlds || currentWorldId || !worlds[0]) return
    setCurrentWorldId(worlds[0].id)
  }, [worlds, currentWorldId, setCurrentWorldId])
}
