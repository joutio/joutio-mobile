import { useSessionBootstrap } from '../hooks/use-session-bootstrap'
import { useSessionLifecycle } from '../hooks/use-session-lifecycle'

/** Effets de session, montés une fois sous le QueryClientProvider. Ne rend rien. */
export function SessionRuntime() {
  // Écouteurs posés avant la restauration : un rafraîchissement refusé au démarrage est repris.
  useSessionLifecycle()
  useSessionBootstrap()
  return null
}
