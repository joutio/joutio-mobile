import { useCallback } from 'react'
import type { IdentityAuthError } from '../lib/auth-service'
import { useSessionStore } from '../session-store'

const SIGN_IN_NOT_FOUND = 'urn:joutio:identity:signInNotFound'

/**
 * Une connexion en attente vit 15 minutes : passé ce délai, identity ne la connaît plus. La connexion est abandonnée
 * comme une session expirée (écran « Ta session a expiré », puis l'écran de connexion). Rend vrai si l'erreur était
 * celle-là.
 */
export function useSignInExpiry() {
  const endSession = useSessionStore((state) => state.endSession)
  return useCallback(
    (error: IdentityAuthError) => {
      if (error.type !== SIGN_IN_NOT_FOUND) return false
      endSession('expired')
      return true
    },
    [endSession],
  )
}
