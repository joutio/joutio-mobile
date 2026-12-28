import { create } from 'zustand'

/**
 * Transition vers le duel (`salon.md`, `matchmaking.md` § 1) : `VersusIntro` vit au-dessus des écrans, ses volets se
 * ferment sur l'écran en cours (salon, recherche, résultat), et le face-à-face reste jusqu'à l'annonce de la manche 1.
 * `played` empêche l'arène de rejouer le face-à-face de la même partie.
 */
export const useVersusTransition = create<{
  launched: { roomId: string; replace: boolean } | null
  played: string | null
  /** `replace` : le duel prend la place de l'écran en cours (salon, recherche, résultat) au lieu de s'empiler. */
  startFromRoom: (roomId: string, options: { replace: boolean }) => void
  markPlayed: (gameId: string) => void
  /** L'annonce de la manche 1 recouvre le face-à-face : l'arène prend le relais. */
  handOver: (gameId: string) => void
  clear: () => void
}>((set) => ({
  launched: null,
  played: null,
  startFromRoom: (roomId, { replace }) => set({ launched: { roomId, replace }, played: null }),
  markPlayed: (played) => set({ played }),
  handOver: (id) => set((state) => (state.played === id ? { launched: null } : state)),
  clear: () => set({ launched: null }),
}))
