import { useAcceptedChallenge } from '@joutio/client/game'
import { usePathname } from 'expo-router'
import { useEffect } from 'react'
import { create } from 'zustand'
import { toast } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

interface AcceptedChallengeState {
  /** Le défi que le joueur vient d'accepter, suivi jusqu'à son salon ; `null` : rien à suivre. */
  challengeId: string | null
  follow: (challengeId: string) => void
  clear: () => void
}

export const useAcceptedChallengeStore = create<AcceptedChallengeState>((set) => ({
  challengeId: null,
  follow: (challengeId) => set({ challengeId }),
  clear: () => set({ challengeId: null }),
}))

/**
 * Un défi accepté (écran Défis ou revanche) attend son salon (`defis.md` § Accepter) : il s'ouvre dès `ROOM_OPENED`,
 * à la place d'un duel ou d'un résultat (une revanche ne ramène pas à l'ancienne partie) ; `FAILED` le dit en toast.
 */
export function AcceptedChallengeRuntime() {
  const t = useT()
  const challengeId = useAcceptedChallengeStore((state) => state.challengeId)
  const clear = useAcceptedChallengeStore((state) => state.clear)
  const challenge = useAcceptedChallenge(challengeId)
  const pathname = usePathname()
  const status = challenge?.status
  const roomId = challenge?.roomId

  useEffect(() => {
    if (status === 'ROOM_OPENED' && roomId) {
      clear()
      const navigate = /^\/(duel|result)\//.test(pathname) ? router.replace : router.push
      navigate({ pathname: '/room/[roomId]', params: { roomId } })
    } else if (status === 'FAILED') {
      clear()
      toast.error(t('challenges.roomFailed'))
    }
  }, [status, roomId, pathname, clear, t])
  return null
}
