import { useEffect } from 'react'
import { create } from 'zustand'
import type { CategoryCode } from '@/design-system'

export type SearchedTopic = { name: string; category: CategoryCode }

/**
 * Transition « Défier le monde » (`matchmaking.md` § 1) : elle vit au-dessus des pages et sert d'attente. La loupe en
 * place, `load` crée la recherche et ouvre sa page ; les volets se rouvrent quand elle se dit prête (`reveal`), ou tout de
 * suite après un échec.
 */
export const useSearchTransition = create<{
  topic: SearchedTopic | null
  load: (() => void) | null
  ready: boolean
  /** Avancée du chargement, de 0 à 1 : la loupe en place, la recherche créée, sa page peinte. Un échec la laisse où elle est. */
  progress: number
  start: (topic: SearchedTopic, load: () => void) => void
  created: () => void
  reveal: () => void
  /** Échec : les volets se rouvrent sur la page de départ, puis `report` signale l'erreur. */
  fail: (report: () => void) => void
  report: (() => void) | null
  clear: () => void
}>((set) => ({
  topic: null,
  load: null,
  ready: false,
  progress: 0,
  report: null,
  start: (topic, load) => set({ topic, load, ready: false, progress: 0.5, report: null }),
  created: () => set({ progress: 0.75 }),
  reveal: () => set({ ready: true, progress: 1 }),
  fail: (report) => set({ ready: true, report }),
  clear: () => set((state) => {
    state.report?.()
    return { topic: null, load: null, ready: false, report: null }
  }),
}))

/** La page de recherche est prête quand ses données sont là (ou en échec) et qu'elle a été peinte. */
export function useRevealSearch(loaded: boolean) {
  const reveal = useSearchTransition((state) => state.reveal)
  useEffect(() => {
    if (!loaded) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(reveal)
    })
    return () => cancelAnimationFrame(frame)
  }, [loaded, reveal])
}
