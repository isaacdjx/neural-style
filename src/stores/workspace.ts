import { create } from 'zustand'

export type LibraryPanel = 'worlds' | 'maps' | 'characters'
export type MobileSection = 'characters' | 'maps' | 'clues'
export type DrawerKind = 'library' | 'character'

interface WorkspaceState {
  currentWorldId: string | null
  setCurrentWorldId: (id: string | null) => void
  instruction: string
  setInstruction: (value: string) => void
  libraryPanel: LibraryPanel
  setLibraryPanel: (panel: LibraryPanel) => void
  mobileSection: MobileSection
  setMobileSection: (section: MobileSection) => void
  drawer: DrawerKind | null
  openDrawer: (drawer: DrawerKind) => void
  closeDrawer: () => void
  selectedCharacterId: string | null
  selectCharacter: (id: string | null) => void
  headerExpanded: boolean
  toggleHeader: () => void
  includeRules: boolean
  setIncludeRules: (value: boolean) => void
  includeRecentStory: boolean
  setIncludeRecentStory: (value: boolean) => void
  selectedCharacterIds: string[]
  toggleCharacterExport: (id: string) => void
  selectedPlaceIds: string[]
  togglePlaceExport: (id: string) => void
  notice: string | null
  setNotice: (notice: string | null) => void
  copyFallback: string | null
  setCopyFallback: (text: string | null) => void
}

export const useWorkspace = create<WorkspaceState>((set) => ({
  currentWorldId: null,
  setCurrentWorldId: (currentWorldId) =>
    set({
      currentWorldId,
      selectedCharacterId: null,
      selectedCharacterIds: [],
      selectedPlaceIds: [],
      headerExpanded: false,
    }),
  instruction: '',
  setInstruction: (instruction) => set({ instruction }),
  libraryPanel: 'worlds',
  setLibraryPanel: (libraryPanel) => set({ libraryPanel }),
  mobileSection: 'characters',
  setMobileSection: (mobileSection) => set({ mobileSection }),
  drawer: null,
  openDrawer: (drawer) => set({ drawer }),
  closeDrawer: () => set({ drawer: null }),
  selectedCharacterId: null,
  selectCharacter: (selectedCharacterId) => set({ selectedCharacterId }),
  headerExpanded: false,
  toggleHeader: () => set((state) => ({ headerExpanded: !state.headerExpanded })),
  includeRules: true,
  setIncludeRules: (includeRules) => set({ includeRules }),
  includeRecentStory: true,
  setIncludeRecentStory: (includeRecentStory) => set({ includeRecentStory }),
  selectedCharacterIds: [],
  toggleCharacterExport: (id) =>
    set((state) => ({
      selectedCharacterIds: state.selectedCharacterIds.includes(id)
        ? state.selectedCharacterIds.filter((item) => item !== id)
        : [...state.selectedCharacterIds, id],
    })),
  selectedPlaceIds: [],
  togglePlaceExport: (id) =>
    set((state) => ({
      selectedPlaceIds: state.selectedPlaceIds.includes(id)
        ? state.selectedPlaceIds.filter((item) => item !== id)
        : [...state.selectedPlaceIds, id],
    })),
  notice: null,
  setNotice: (notice) => set({ notice }),
  copyFallback: null,
  setCopyFallback: (copyFallback) => set({ copyFallback }),
}))
