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
  /** L'invité vient de s'inscrire sous la même session : il a un compte avant que l'écran de session ne le dise. */
  registered: boolean
  /** Joueur de la session ouverte ; un cache par joueur. */
  userId: string | null
  /** Connexion en attente d'actions (date de naissance, CGU) : sans session ni jeton, ou par-dessus celle d'un invité. */
  pendingSignIn: PendingSignIn | null
  endReason: SessionEndReason | null
  /** Suspension : fin et motif annoncés par le serveur. */
  suspension: SuspensionInfo | null
  setSession: (authenticated: boolean) => void
  setPendingSignIn: (pending: PendingSignIn | null) => void
  endSession: (reason: SessionEndReason, suspension?: SuspensionInfo) => void
  /** Compte suspendu, refusé à la connexion ; l'invité qui l'essayait garde sa session. */
  refuseSignIn: (suspension?: SuspensionInfo) => void
  acknowledgeEnd: () => void
  setReady: () => void
}

export const useSessionStore = create<SessionState>((set) => ({
  ready: false,
  authenticated: false,
  registered: false,
  userId: null,
  pendingSignIn: null,
  endReason: null,
  suspension: null,
  setSession: (authenticated) =>
    set((state) => {
      const userId = authenticated ? getUserId() : null
      const registered = authenticated && state.authenticated && userId === state.userId
      return { authenticated, registered, userId, pendingSignIn: null, endReason: null, suspension: null }
    }),
  setPendingSignIn: (pendingSignIn) => set({ pendingSignIn }),
  endSession: (endReason, suspension) =>
    set({ authenticated: false, registered: false, userId: null, pendingSignIn: null, endReason, suspension: suspension ?? null }),
  refuseSignIn: (suspension) => set({ pendingSignIn: null, endReason: 'suspended', suspension: suspension ?? null }),
  acknowledgeEnd: () => set({ endReason: null, suspension: null }),
  setReady: () => set({ ready: true }),
}))

/** Joueur de la session ouverte, `undefined` sans session. */
export const useSessionUserId = () => useSessionStore((state) => state.userId) ?? undefined
