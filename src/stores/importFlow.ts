import { create } from 'zustand'

import type { DiffEntry } from '@/protocol/diff'
import type { InstanceForgeV1 } from '@/protocol/schema'

interface ImportFlowState {
  open: boolean
  draft: string
  error: string | null
  pending: InstanceForgeV1 | null
  entries: DiffEntry[]
  openPaste: (draft?: string) => void
  openConfirm: (data: InstanceForgeV1, entries: DiffEntry[]) => void
  setDraft: (draft: string) => void
  setError: (error: string | null) => void
  close: () => void
}

export const useImportFlow = create<ImportFlowState>((set) => ({
  open: false,
  draft: '',
  error: null,
  pending: null,
  entries: [],
  openPaste: (draft = '') => set({ open: true, draft, error: null, pending: null, entries: [] }),
  openConfirm: (data, entries) => set({ open: true, pending: data, entries, error: null }),
  setDraft: (draft) => set({ draft }),
  setError: (error) => set({ error }),
  close: () => set({ open: false, error: null, pending: null, entries: [] }),
}))
