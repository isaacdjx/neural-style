import { create } from 'zustand'

export type LibraryPanel = 'worlds' | 'maps' | 'characters'
export type DrawerPanel = LibraryPanel | 'protocol'

interface WorkspaceState {
  libraryPanel: LibraryPanel
  setLibraryPanel: (panel: LibraryPanel) => void
  drawer: DrawerPanel | null
  openDrawer: (panel: DrawerPanel) => void
  closeDrawer: () => void
}

export const useWorkspace = create<WorkspaceState>((set) => ({
  libraryPanel: 'worlds',
  setLibraryPanel: (libraryPanel) => set({ libraryPanel }),
  drawer: null,
  openDrawer: (panel) =>
    set((state) => ({
      drawer: panel,
      libraryPanel: panel === 'protocol' ? state.libraryPanel : panel,
    })),
  closeDrawer: () => set({ drawer: null }),
}))
