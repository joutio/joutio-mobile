import type { ShareKind } from '@joutio/client/core/share'
import { Redirect, useLocalSearchParams, type Href } from 'expo-router'
import { useEffect } from 'react'
import { useAskAccount, useIsGuest, useSessionStore } from '@/features/auth'
import { router } from '@/shared/navigation/router'

/**
 * Lien universel `go.joutio.com/{p|t|j}/{id}` ouvert par l'app installée (`partage.md` § 2) : l'écran correspondant
 * s'ouvre. Sans session, l'arrivée passe par la connexion (le salon garde sa reprise par `join/[roomId]`).
 */
export function ShareLinkRoute({ kind }: { kind: ShareKind }) {
  const { id } = useLocalSearchParams<{ id: string }>()
  const authenticated = useSessionStore((state) => state.authenticated)

  if (kind === 'room') return <Redirect href={{ pathname: '/join/[roomId]', params: { roomId: id } }} />
  if (!authenticated) return <Redirect href="/" />
  if (kind === 'profile') return <OpenInTabs href={{ pathname: '/home/player/[id]', params: { id } }} memberOnly />
  return <OpenInTabs href={{ pathname: '/home/topic/[id]', params: { id } }} />
}

/**
 * Revient aux onglets déjà ouverts sous le lien, puis y ouvre la fiche. Un `Redirect` remplacerait le lien par une
 * **seconde** barre d'onglets, posée sur la première, où toucher Accueil ne fermerait pas la fiche. `memberOnly` : un invité trouve la page
 * du compte à la place.
 */
function OpenInTabs({ href, memberOnly = false }: { href: Href; memberOnly?: boolean }) {
  const closed = useIsGuest() && memberOnly
  const ask = useAskAccount()
  useEffect(() => {
    if (!closed) return router.dismissTo(href)
    router.dismissTo('/home')
    ask('social', href)
  }, [href, closed, ask])
  return null
}
