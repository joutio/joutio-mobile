import { create } from 'zustand'

/** Questions déjà signalées pendant la session : le signalement a son écran, Détails du duel en garde la trace. */
export const useReportedQuestions = create<{ ids: readonly string[]; add: (id: string) => void }>((set) => ({
  ids: [],
  add: (id) => set((state) => ({ ids: [...state.ids, id] })),
}))
