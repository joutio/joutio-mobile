import { create } from 'zustand'

/**
 * Transition vers le duel (`salon.md`, `matchmaking.md` § 1) : `VersusIntro` vit au-dessus des écrans, ses volets se
 * ferment sur l'écran en cours (salon, recherche, résultat), et le face-à-face reste jusqu'à l'annonce de la manche 1.
 * `played` empêche l'arène de rejouer le face-à-face de la même partie.
 */
export const useVersusTransition = create<{
  launched: { roomId: string; replace: boolean } | null
  played: string | null
  /** Partie dont le départ est donné : le face-à-face joue sa fin sur l'annonce de la manche 1. */
  released: string | null
  /** `replace` : le duel prend la place de l'écran en cours (salon, recherche, résultat) au lieu de s'empiler. */
  startFromRoom: (roomId: string, options: { replace: boolean }) => void
  markPlayed: (gameId: string) => void
  release: (gameId: string) => void
  /** La partie a dépassé le face-à-face sans que son départ soit passé par lui : il se retire sans jouer sa fin. */
  handOver: (gameId: string) => void
  clear: () => void
}>((set) => ({
  launched: null,
  played: null,
  released: null,
  startFromRoom: (roomId, { replace }) => set({ launched: { roomId, replace }, played: null, released: null }),
  markPlayed: (played) => set({ played }),
  release: (released) => set({ released }),
  handOver: (id) => set((state) => (state.played === id && state.released !== id ? { launched: null } : state)),
  clear: () => set({ launched: null }),
}))
