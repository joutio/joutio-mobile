import { Redirect } from 'expo-router'
import { useSessionStore } from '@/features/auth'
import { usePendingJoin } from '@/shared/stores/pending-join-store'

/** Entrée normale selon la session, avec reprise d'un lien de salon après connexion. */
export default function Index() {
  const authenticated = useSessionStore((state) => state.authenticated)
  const pendingJoin = usePendingJoin((state) => state.roomId)
  if (!authenticated) return <Redirect href="/login" />
  // Lien de salon ouvert avant la connexion : on y revient une fois le joueur connecté.
  if (pendingJoin) return <Redirect href={{ pathname: '/join/[roomId]', params: { roomId: pendingJoin } }} />
  return <Redirect href="/home" />
}
