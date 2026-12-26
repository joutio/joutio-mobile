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

/**
 * Une connexion chez identity. La session ne s'ouvre (ou les actions ne se présentent) qu'après la durée minimale, encore
 * en attente. Un compte suspendu (`403` d'identity) termine la session avec sa fin et son motif.
 */
function useSignInCommand<Variables = void>(login: (variables: Variables) => Promise<MobileSignIn | null>) {
  const admit = useAdmit()
  const endSession = useSessionStore((state) => state.endSession)
  return useCommand<Variables, MobileSignIn | null, IdentityAuthError>(login, {
    onSuccess: admit,
    onError: (error) => {
      if (error.statusCode === 403 && error.type?.includes('accountSuspended')) endSession('suspended', error.suspension)
    },
  })
}

export function useRequestLoginCode() {
  return useCommand<string, void, IdentityAuthError>((email) => requestLoginCode(email))
}

/** Vérifie le code, puis ouvre la session ou présente les actions demandées. */
export function useLoginWithCode() {
  return useSignInCommand<{ email: string; code: string }>(({ email, code }) => loginWithCode(email, code))
}

/** Sélecteur de compte Google natif, puis connexion identity. Annuler ne fait rien. */
export function useLoginWithGoogle() {
  return useSignInCommand(async () => {
    const idToken = await signInWithGoogle()
    return idToken ? loginWithGoogle(idToken) : null
  })
}

/** Login Facebook natif (Limited Login sur iOS), puis connexion identity. Annuler ne fait rien. */
export function useLoginWithFacebook() {
  return useSignInCommand(async () => {
    const credential = await signInWithFacebook()
    return credential ? loginWithFacebook(credential) : null
  })
}

/** Action date de naissance de la connexion en attente. */
export function useCompleteBirthDate(signInId: string) {
  return useSignInCommand<string>((birthDate) => completeBirthDate(signInId, birthDate))
}

/** Action CGU de la connexion en attente, à la version présentée. */
export function useAcceptTerms(signInId: string) {
  return useSignInCommand<string>((version) => acceptTerms(signInId, version))
}

export function useLogout() {
  const setSession = useSessionStore((state) => state.setSession)
  // La session se ferme après la durée minimale : le bouton reste en attente jusqu'au changement d'écran.
  return useCommand(
    async () => {
      await logout()
      // Sessions natives des fournisseurs, best-effort : la session Joutio est déjà purgée.
      await Promise.all([signOutGoogle(), signOutFacebook()])
    },
    { onSettled: () => setSession(false) },
  )
}
