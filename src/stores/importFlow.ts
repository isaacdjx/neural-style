import { create } from 'zustand'

import type { InstanceForgeV1 } from '@/protocol/schema'

interface ImportFlowState {
  open: boolean
  draft: string
  error: string | null
  pending: InstanceForgeV1 | null
  openPaste: (draft?: string) => void
  openConfirm: (data: InstanceForgeV1) => void
  setDraft: (draft: string) => void
  setError: (error: string | null) => void
  close: () => void
}

export const useImportFlow = create<ImportFlowState>((set) => ({
  open: false,
  draft: '',
  error: null,
  pending: null,
  openPaste: (draft = '') => set({ open: true, draft, error: null, pending: null }),
  openConfirm: (data) => set({ open: true, pending: data, error: null }),
  setDraft: (draft) => set({ draft }),
  setError: (error) => set({ error }),
  close: () => set({ open: false, error: null, pending: null }),
}))
