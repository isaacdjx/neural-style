import { create } from 'zustand'

export type LibraryPanel = 'settings' | 'maps' | 'characters'
export type MobileSection = 'settings' | 'characters' | 'maps' | 'clues' | 'protocol'
export type DrawerKind = 'library' | 'character'

interface WorkspaceState {
  currentBookId: string | null
  currentWorldId: string | null
  /** 回到书架。不进入任何书或世界。 */
  showBooks: () => void
  /** 打开一本书，停留在小世界列表，不进入世界。 */
  openBook: (bookId: string) => void
  /** 进入小世界，之后才能编辑剧情、地图和设定。 */
  enterWorld: (worldId: string, bookId: string) => void
  /** 离开当前小世界，回到它所属的书。 */
  leaveWorld: () => void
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
  setSelectedCharacterIds: (ids: string[]) => void
  toggleCharacterExport: (id: string) => void
  selectedPlaceIds: string[]
  togglePlaceExport: (id: string) => void
  notice: string | null
  setNotice: (notice: string | null) => void
  copyFallback: string | null
  setCopyFallback: (text: string | null) => void
}

function clearedSelection() {
  return {
    selectedCharacterId: null as string | null,
    selectedCharacterIds: [] as string[],
    selectedPlaceIds: [] as string[],
    headerExpanded: false,
  }
}

export const useWorkspace = create<WorkspaceState>((set) => ({
  currentBookId: null,
  currentWorldId: null,
  showBooks: () => set({ currentBookId: null, currentWorldId: null, ...clearedSelection() }),
  openBook: (currentBookId) => set({ currentBookId, currentWorldId: null, ...clearedSelection() }),
  enterWorld: (currentWorldId, currentBookId) =>
    set((state) => {
      const sameWorld = state.currentWorldId === currentWorldId
      return {
        currentWorldId,
        currentBookId,
        libraryPanel: 'settings',
        mobileSection: sameWorld ? state.mobileSection : 'protocol',
        selectedCharacterId: sameWorld ? state.selectedCharacterId : null,
        selectedCharacterIds: sameWorld ? state.selectedCharacterIds : [],
        selectedPlaceIds: sameWorld ? state.selectedPlaceIds : [],
        headerExpanded: false,
      }
    }),
  leaveWorld: () => set({ currentWorldId: null, ...clearedSelection() }),
  instruction: '',
  setInstruction: (instruction) => set({ instruction }),
  libraryPanel: 'settings',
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
  setSelectedCharacterIds: (selectedCharacterIds) => set({ selectedCharacterIds }),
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
