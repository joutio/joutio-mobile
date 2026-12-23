import { createApiClient } from './api-client'
import { config } from './config'
import { clearSession, getAccessToken, refreshAccessToken, SessionRefreshError, SignInActionsRequiredError } from './auth'

const ACCOUNT_SUSPENDED_TYPE = 'urn:joutio:authorization:accountSuspended'
const UNKNOWN_USER_TYPE = 'urn:joutio:authentification:unknownUser'

export const api = createApiClient({
  baseUrl: config.apiUrl,
  getAuthToken: () => getAccessToken(),
  onError: (error) => {
    if (error.statusCode === 403 && error.type === ACCOUNT_SUSPENDED_TYPE) {
      const body = error as { suspendedUntil?: string; suspensionReason?: string }
      void clearSession('suspended', { until: body.suspendedUntil, reason: body.suspensionReason })
      return
    }
    if (error.statusCode === 401 && error.type === UNKNOWN_USER_TYPE) {
      void clearSession('unknownUser')
      return
    }
    // Erreur gérée par l'écran (état d'erreur, bandeau) : un avertissement suffit, pas de LogBox rouge.
    if (__DEV__) console.warn(`[API] ${error.statusCode ?? '?'}: ${error.message}`)
  },
  onRejectedAfterRefresh: () => {
    void clearSession('expired')
  },
  onUnauthorized: async () => {
    try {
      await refreshAccessToken()
      return true
    } catch (error) {
      if (__DEV__)
        console.warn(
          '[auth] renouvellement refusé',
          error instanceof SessionRefreshError ? { message: error.message, definitive: error.definitive, reason: error.reason } : error,
        )
      // Actions requises : la session est déjà rendue à la reprise de connexion.
      if (error instanceof SignInActionsRequiredError) return false
      if (error instanceof SessionRefreshError && !error.definitive) {
        // Incident réseau/5xx : on ne purge pas la session, le prochain appel réessaiera.
        return false
      }
      const reason = error instanceof SessionRefreshError ? (error.reason ?? 'expired') : 'expired'
      await clearSession(reason)
      return false
    }
  },
})
