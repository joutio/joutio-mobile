import { useCommand } from '@joutio/client/core'
import { useCallback } from 'react'
import { logout, persistSession } from '@/lib/auth'
import {
  acceptTerms,
  completeBirthDate,
  IdentityAuthError,
  loginWithCode,
  loginWithFacebook,
  loginWithGoogle,
  requestLoginCode,
  type MobileSignIn,
} from '../lib/auth-service'
import { signInWithFacebook, signOutFacebook } from '../lib/facebook'
import { signInWithGoogle, signOutGoogle } from '../lib/google'
import { useSessionStore } from '../session-store'

/**
 * Connexion par identity (hors BFF, hors contrat de la lib) : des commandes de l'app (`useCommand`). Une connexion admise ouvre la
 * session (un cache par session, `JoutioRoot`) ; une connexion en attente présente ses actions.
 */
export function useAdmit() {
  const setSession = useSessionStore((state) => state.setSession)
  const setPendingSignIn = useSessionStore((state) => state.setPendingSignIn)
  return useCallback(
    async (signIn: MobileSignIn | null) => {
      if (!signIn) return
      if (signIn.status === 'ACTIONS_REQUIRED' && signIn.signInId) {
        setPendingSignIn({ signInId: signIn.signInId, actions: signIn.actions, termsVersion: signIn.termsVersion })
        return
      }
      if (!signIn.tokens) return
      await persistSession({ ...signIn.tokens, userId: signIn.userId })
      setSession(true)
    },
    [setPendingSignIn, setSession],
  )
}

/** Connexion qui échoue sur un compte suspendu (`403` d'identity) : la session se termine avec sa fin et son motif. */
function useSignIn() {
  const admit = useAdmit()
  const endSession = useSessionStore((state) => state.endSession)
  return async (login: () => Promise<MobileSignIn | null>) => {
    try {
      await admit(await login())
    } catch (error) {
      if (error instanceof IdentityAuthError && error.status === 403 && error.type?.includes('accountSuspended')) endSession('suspended', error.suspension)
      throw error
    }
  }
}

export function useRequestLoginCode() {
  return useCommand<string, void, IdentityAuthError>((email) => requestLoginCode(email))
}

/** Vérifie le code, puis ouvre la session ou présente les actions demandées. */
export function useLoginWithCode() {
  const signIn = useSignIn()
  return useCommand<{ email: string; code: string }, void, IdentityAuthError>(({ email, code }) => signIn(() => loginWithCode(email, code)))
}

/** Sélecteur de compte Google natif, puis connexion identity. Annuler ne fait rien. */
export function useLoginWithGoogle() {
  const signIn = useSignIn()
  return useCommand<void, void, IdentityAuthError>(() =>
    signIn(async () => {
      const idToken = await signInWithGoogle()
      return idToken ? loginWithGoogle(idToken) : null
    }),
  )
}

/** Login Facebook natif (Limited Login sur iOS), puis connexion identity. Annuler ne fait rien. */
export function useLoginWithFacebook() {
  const signIn = useSignIn()
  return useCommand<void, void, IdentityAuthError>(() =>
    signIn(async () => {
      const credential = await signInWithFacebook()
      return credential ? loginWithFacebook(credential) : null
    }),
  )
}

/** Action date de naissance de la connexion en attente. */
export function useCompleteBirthDate(signInId: string) {
  const signIn = useSignIn()
  return useCommand<string, void, IdentityAuthError>((birthDate) => signIn(() => completeBirthDate(signInId, birthDate)))
}

/** Action CGU de la connexion en attente, à la version présentée. */
export function useAcceptTerms(signInId: string) {
  const signIn = useSignIn()
  return useCommand<string, void, IdentityAuthError>((version) => signIn(() => acceptTerms(signInId, version)))
}

export function useLogout() {
  const setSession = useSessionStore((state) => state.setSession)
  return useCommand(async () => {
    try {
      await logout()
      // Sessions natives des fournisseurs, best-effort : la session Joutio est déjà purgée.
      await Promise.all([signOutGoogle(), signOutFacebook()])
    } finally {
      setSession(false)
    }
  })
}
