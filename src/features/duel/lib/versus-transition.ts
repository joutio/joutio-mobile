import { create } from 'zustand'

/**
 * Transition vers le duel (`salon.md`, `matchmaking.md` § 1) : `VersusIntro` vit au-dessus des écrans, ses volets se
 * ferment sur le salon (`gameId`) ou sur l'écran qui a lancé un salon (`launched`), et le face-à-face reste jusqu'à
 * l'annonce de la manche 1. `played` empêche
 * l'arène de rejouer le face-à-face de la même partie.
 */
export const useVersusTransition = create<{
  gameId: string | null
  launched: { roomId: string; replace: boolean } | null
  played: string | null
  start: (gameId: string) => void
  /** `replace` : le duel prend la place de l'écran en cours (recherche, résultat) au lieu de s'empiler. */
  startFromRoom: (roomId: string, options: { replace: boolean }) => void
  markPlayed: (gameId: string) => void
  /** L'annonce de la manche 1 recouvre le face-à-face : l'arène prend le relais. */
  handOver: (gameId: string) => void
  clear: () => void
}>((set) => ({
  gameId: null,
  launched: null,
  played: null,
  start: (gameId) => set({ gameId, launched: null, played: gameId }),
  startFromRoom: (roomId, { replace }) => set({ launched: { roomId, replace }, gameId: null, played: null }),
  markPlayed: (played) => set({ played }),
  handOver: (id) => set((state) => (state.played === id ? { gameId: null, launched: null } : state)),
  clear: () => set({ gameId: null, launched: null }),
}))
