import { useSessionScreen, type GuestReason } from '@joutio/client/account'
import type { Href } from 'expo-router'
import { useCallback } from 'react'
import { router } from '@/shared/navigation/router'
import { useAfterSignIn } from '@/shared/stores/after-sign-in-store'
import { useSessionStore } from '../session-store'

/** Le joueur joue sans compte ; faux dès son inscription. À lire sous session. */
export function useIsGuest() {
  const registered = useSessionStore((state) => state.registered)
  const guest = useSessionScreen().data?.guest ?? false
  return guest && !registered
}

/**
 * La page du compte, poussée par-dessus l'écran de l'invité : tout ce qui demande un compte l'ouvre. Inscrit, il retrouve cet écran ; entré
 * dans un compte qui existait, l'app repart avec l'autre joueur, sur `back` (par défaut, l'Accueil).
 */
export function useAskAccount() {
  const remember = useAfterSignIn((state) => state.set)
  return useCallback(
    (reason: GuestReason, back: Href | null = null) => {
      remember(back)
      router.push({ pathname: '/account', params: { reason } })
    },
    [remember],
  )
}
