import { create } from 'zustand'
import { getUserId } from '@/lib/auth'
import type { SessionEndReason, SuspensionInfo } from '@/shared/types/session'
import type { MobileSignIn } from './lib/auth-service'

/** Connexion en attente : ce qu'identity demande encore avant d'admettre le joueur. */
export type PendingSignIn = Pick<MobileSignIn, 'signInId' | 'actions' | 'termsVersion'> & { signInId: string }

interface SessionState {
  /** Restauration terminée au démarrage. */
  ready: boolean
  authenticated: boolean
  /** Joueur de la session ouverte ; un cache par joueur. */
  userId: string | null
  /** Connexion en attente d'actions (date de naissance, CGU), sans session ni jeton. */
  pendingSignIn: PendingSignIn | null
  endReason: SessionEndReason | null
  /** Suspension : fin et motif annoncés par le serveur. */
  suspension: SuspensionInfo | null
  setSession: (authenticated: boolean) => void
  setPendingSignIn: (pending: PendingSignIn | null) => void
  endSession: (reason: SessionEndReason, suspension?: SuspensionInfo) => void
  acknowledgeEnd: () => void
  setReady: () => void
}

export const useSessionStore = create<SessionState>((set) => ({
  ready: false,
  authenticated: false,
  userId: null,
  pendingSignIn: null,
  endReason: null,
  suspension: null,
  setSession: (authenticated) => set({ authenticated, userId: authenticated ? getUserId() : null, pendingSignIn: null, endReason: null, suspension: null }),
  setPendingSignIn: (pendingSignIn) => set({ pendingSignIn }),
  endSession: (endReason, suspension) => set({ authenticated: false, userId: null, pendingSignIn: null, endReason, suspension: suspension ?? null }),
  acknowledgeEnd: () => set({ endReason: null, suspension: null }),
  setReady: () => set({ ready: true }),
}))

/** Joueur de la session ouverte, `undefined` sans session. */
export const useSessionUserId = () => useSessionStore((state) => state.userId) ?? undefined
