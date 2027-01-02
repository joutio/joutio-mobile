import { useCommand } from '@joutio/client/core'
import { useCallback } from 'react'
import { currentRefreshToken, logout, persistSession } from '@/lib/auth'
import { realtime } from '@/lib/realtime'
import { useAfterSignIn } from '@/shared/stores/after-sign-in-store'
import {
  acceptTerms,
  completeBirthDate,
  enterAsGuest,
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
 * Connexion par identity (hors du contrat de la lib) : des commandes de l'app (`useCommand`). Une connexion admise ouvre la
 * session (un cache par session, `JoutioRoot`) ; une connexion en attente présente ses actions. Un invité qui s'inscrit garde sa session
 * et son cache : la connexion temps réel repart avec ses nouveaux droits, et relit les écrans.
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
      const wasOpen = useSessionStore.getState().authenticated
      setSession(true)
      if (wasOpen) realtime.restart()
      // Inscrit, l'invité retrouve son écran : aucun autre ne s'ouvrira.
      if (useSessionStore.getState().registered) useAfterSignIn.getState().set(null)
    },
    [setPendingSignIn, setSession],
  )
}

/**
 * Une connexion chez identity. La session ne s'ouvre (ou les actions ne se présentent) qu'après la durée minimale, encore
 * en attente. Un compte suspendu (`403` d'identity) est refusé avec sa fin et son motif.
 */
function useSignInCommand<Variables = void>(login: (variables: Variables) => Promise<MobileSignIn | null>) {
  const admit = useAdmit()
  const refuseSignIn = useSessionStore((state) => state.refuseSignIn)
  return useCommand<Variables, MobileSignIn | null, IdentityAuthError>(login, {
    onSuccess: admit,
    onError: (error) => {
      if (error.statusCode === 403 && error.type?.includes('accountSuspended')) refuseSignIn(error.suspension)
    },
  })
}

export function useRequestLoginCode() {
  return useCommand<string, void, IdentityAuthError>((email) => requestLoginCode(email))
}

/** L'invité qui se connecte ; `undefined` sans session. */
const guestToken = async () => (await currentRefreshToken()) ?? undefined

/** Jouer sans compte. */
export function usePlayAsGuest() {
  return useSignInCommand(enterAsGuest)
}

/** Vérifie le code, puis ouvre la session ou présente les actions demandées. */
export function useLoginWithCode() {
  return useSignInCommand<{ email: string; code: string }>(async ({ email, code }) => loginWithCode(email, code, await guestToken()))
}

/** Sélecteur de compte Google natif, puis connexion identity. Annuler ne fait rien. */
export function useLoginWithGoogle() {
  return useSignInCommand(async () => {
    const idToken = await signInWithGoogle()
    return idToken ? loginWithGoogle(idToken, await guestToken()) : null
  })
}

/** Login Facebook natif (Limited Login sur iOS), puis connexion identity. Annuler ne fait rien. */
export function useLoginWithFacebook() {
  return useSignInCommand(async () => {
    const credential = await signInWithFacebook()
    return credential ? loginWithFacebook(credential, await guestToken()) : null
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
