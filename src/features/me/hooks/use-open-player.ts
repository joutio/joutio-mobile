import { useSegments } from 'expo-router'
import { useCallback } from 'react'
import { useIsGuest, useSessionUserId } from '@/features/auth'
import { router } from '@/shared/navigation/router'

/** Piles d'onglets qui portent une Fiche joueur (`(tabs)/<pile>/player/[id]`). */
const PLAYER_PATHS = {
  home: '/home/player/[id]',
  topics: '/topics/player/[id]',
  profile: '/profile/player/[id]',
  social: '/social/player/[id]',
} as const

type Stack = keyof typeof PLAYER_PATHS

/**
 * Ouvrir la fiche d'un joueur (`primitives.md` § Identité d'un joueur) dans la pile de l'onglet courant (Accueil hors
 * onglets), le Profil pour soi. Les écrans immersifs (duel, salon, matchmaking) ne l'utilisent
 * pas. Un invité n'ouvre aucune fiche. Le badge Premium vient de la carte du joueur (`PlayerCard.premium`).
 */
export function useOpenPlayer() {
  const myId = useSessionUserId()
  const guest = useIsGuest()
  const segments = useSegments() as string[]
  const tab = segments[segments.indexOf('(tabs)') + 1]
  const stack: Stack = segments.includes('(tabs)') ? tab && tab in PLAYER_PATHS ? (tab as Stack) : 'home' : 'home'

  return useCallback(
    (playerId: string | null | undefined): (() => void) | undefined => {
      if (!playerId || guest) return undefined
      if (playerId === myId) return () => router.navigate('/profile')
      return () => router.push({ pathname: PLAYER_PATHS[stack], params: { id: playerId } })
    },
    [myId, guest, stack],
  )
}
