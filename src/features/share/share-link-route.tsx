import type { ShareKind } from '@joutio/client/core/share'
import { Redirect, useLocalSearchParams, type Href } from 'expo-router'
import { useEffect } from 'react'
import { useSessionStore } from '@/features/auth'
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
  return <OpenInTabs href={kind === 'profile' ? { pathname: '/home/player/[id]', params: { id } } : { pathname: '/home/topic/[id]', params: { id } }} />
}

/**
 * Revient aux onglets déjà ouverts sous le lien, puis y ouvre la fiche. Un `Redirect` remplacerait le lien par une
 * **seconde** barre d'onglets, posée sur la première, où toucher Accueil ne fermerait pas la fiche.
 */
function OpenInTabs({ href }: { href: Href }) {
  useEffect(() => {
    router.dismissTo(href)
  }, [href])
  return null
}
