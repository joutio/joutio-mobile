import { useEffect } from 'react'
import { onSessionEnded, onSignInActionsRequired } from '@/lib/auth'
import { resumeSignIn } from '../lib/auth-service'
import { useSessionStore } from '../session-store'
import { useAdmit } from './use-login'

/**
 * Relie les fins de session des appels API (401, 403) à l'état de l'app, et reprend la connexion quand identity
 * demande des actions au rafraîchissement (`interaction_required`). Une session terminée change de cache
 * (`JoutioRoot`) : un autre compte ne voit jamais les données du précédent.
 */
export function useSessionLifecycle() {
  const endSession = useSessionStore((state) => state.endSession)
  const setSession = useSessionStore((state) => state.setSession)
  const admit = useAdmit()
  useEffect(() => onSessionEnded((reason, suspension) => endSession(reason, suspension)), [endSession])
  useEffect(
    () =>
      onSignInActionsRequired((refreshToken) => {
        setSession(false)
        resumeSignIn(refreshToken)
          .then(admit)
          .catch(() => endSession('expired'))
      }),
    [admit, endSession, setSession],
  )
}
