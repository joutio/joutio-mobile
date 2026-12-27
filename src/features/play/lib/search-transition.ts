import { useEffect } from 'react'
import { create } from 'zustand'
import type { CategoryCode } from '@/design-system'

export type SearchedTopic = { name: string; category: CategoryCode }

/**
 * Transition « Défier le monde » (`matchmaking.md` § 1) : elle vit au-dessus des pages et sert d'attente. Volets fermés,
 * `arrival` ouvre la recherche ; ils se rouvrent quand la page se dit prête (`reveal`), ou tout de suite après un échec.
 */
export const useSearchTransition = create<{
  topic: SearchedTopic | null
  arrival: (() => void) | null
  ready: boolean
  start: (topic: SearchedTopic) => void
  arrive: (arrival: () => void) => void
  reveal: () => void
  /** Échec : les volets se rouvrent sur la page de départ, puis `report` signale l'erreur. */
  fail: (report: () => void) => void
  report: (() => void) | null
  clear: () => void
}>((set) => ({
  topic: null,
  arrival: null,
  ready: false,
  report: null,
  start: (topic) => set({ topic, arrival: null, ready: false, report: null }),
  arrive: (arrival) => set({ arrival }),
  reveal: () => set({ ready: true }),
  fail: (report) => set({ ready: true, report }),
  clear: () => set((state) => {
    state.report?.()
    return { topic: null, arrival: null, ready: false, report: null }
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
