import { useCallback } from 'react'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import type { IdentityAuthError } from '../lib/auth-service'
import { useSessionStore } from '../session-store'

const SIGN_IN_NOT_FOUND = 'urn:joutio:identity:signInNotFound'

/**
 * Une connexion en attente vit 15 minutes : passé ce délai, identity ne la connaît plus. La connexion est abandonnée
 * comme une session expirée (écran « Ta session a expiré », puis l'écran de connexion) ; un invité garde la sienne et revient à la
 * connexion. Rend vrai si l'erreur était celle-là.
 */
export function useSignInExpiry() {
  const t = useT()
  const endSession = useSessionStore((state) => state.endSession)
  const setPendingSignIn = useSessionStore((state) => state.setPendingSignIn)
  return useCallback(
    (error: IdentityAuthError) => {
      if (error.type !== SIGN_IN_NOT_FOUND) return false
      if (useSessionStore.getState().authenticated) {
        setPendingSignIn(null)
        toastError(error, t('birth.error'))
      } else endSession('expired')
      return true
    },
    [endSession, setPendingSignIn, t],
  )
}
