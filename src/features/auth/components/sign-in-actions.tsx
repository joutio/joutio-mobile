import type { PendingSignIn } from '../session-store'
import { BirthDateScreen } from './birth-date-screen'
import { TermsScreen } from './terms-screen'

/**
 * Connexion en attente : les actions qu'identity demande, une à la fois, dans son ordre (date de naissance, puis
 * CGU). La dernière accomplie ouvre la session.
 */
export function SignInActions({ pending }: { pending: PendingSignIn }) {
  const [action] = pending.actions
  if (action === 'TERMS' && pending.termsVersion) return <TermsScreen signInId={pending.signInId} version={pending.termsVersion} />
  return <BirthDateScreen signInId={pending.signInId} />
}
