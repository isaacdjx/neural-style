import { create } from 'zustand'

import { canPickDirectory } from '@/lib/libraryDirectory'

interface LibrarySourceState {
  mode: 'browser' | 'folder'
  folderName: string | null
  needsPermission: boolean
  dialogOpen: boolean
  busy: boolean
  error: string | null
  canPick: boolean
  setDialogOpen: (open: boolean) => void
  patch: (
    partial: Partial<
      Pick<LibrarySourceState, 'mode' | 'folderName' | 'needsPermission' | 'busy' | 'error' | 'dialogOpen'>
    >,
  ) => void
}

export const useLibrarySource = create<LibrarySourceState>((set) => ({
  mode: 'browser',
  folderName: null,
  needsPermission: false,
  dialogOpen: false,
  busy: false,
  error: null,
  canPick: canPickDirectory(),
  setDialogOpen: (dialogOpen) => set({ dialogOpen }),
  patch: (partial) => set(partial),
}))
