import { Redirect } from 'expo-router'
import { useEffect } from 'react'
import { useSessionStore } from '@/features/auth'
import { useAfterSignIn } from '@/shared/stores/after-sign-in-store'

/** Entrée normale selon la session. */
export default function Index() {
  const authenticated = useSessionStore((state) => state.authenticated)
  return authenticated ? <SignedIn /> : <Redirect href="/login" />
}

/** Session ouverte : l'écran demandé avant la connexion, une fois ; sinon l'Accueil. */
function SignedIn() {
  const href = useAfterSignIn((state) => state.href)
  const forget = useAfterSignIn((state) => state.set)
  useEffect(() => () => forget(null), [forget])
  return <Redirect href={href ?? '/home'} />
}
