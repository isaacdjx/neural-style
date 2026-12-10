import { create } from 'zustand'

import { exportArchive, readArchive, type ArchivePlan } from '@/protocol/archive'
import { useWorkspace } from '@/stores/workspace'

interface ArchiveFlowState {
  plan: ArchivePlan | null
  error: string | null
  openPlan: (plan: ArchivePlan) => void
  fail: (error: string) => void
  close: () => void
}

export const useArchiveFlow = create<ArchiveFlowState>((set) => ({
  plan: null,
  error: null,
  openPlan: (plan) => set({ plan, error: null }),
  fail: (error) => set({ plan: null, error }),
  close: () => set({ plan: null, error: null }),
}))

export async function downloadArchive(): Promise<void> {
  const blob = await exportArchive()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'instanceforge.zip'
  link.click()
  URL.revokeObjectURL(url)
  useWorkspace.getState().setNotice('已导出项目包')
}

export async function stageArchive(file: File): Promise<void> {
  try {
    const plan = await readArchive(file)
    useArchiveFlow.getState().openPlan(plan)
  } catch (caught) {
    useArchiveFlow.getState().fail(caught instanceof Error ? caught.message : '无法读取项目包')
  }
}
