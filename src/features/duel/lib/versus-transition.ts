import { create } from 'zustand'

/**
 * Transition salon → duel (`salon.md`) : `VersusIntro` vit au-dessus des écrans, ses volets se ferment sur le salon puis
 * se rouvrent sur l'arène. `played` empêche l'arène de rejouer le face-à-face de la même partie.
 */
export const useVersusTransition = create<{
  gameId: string | null
  played: string | null
  start: (gameId: string) => void
  clear: () => void
}>((set) => ({
  gameId: null,
  played: null,
  start: (gameId) => set({ gameId, played: gameId }),
  clear: () => set({ gameId: null }),
}))
