import { contentOfPages } from '@joutio/client/core'
import {
  useAcceptChallenge,
  useCancelChallenge,
  useChallengesScreen,
  useDeclineChallenge,
  useRemindChallenge,
  type ChallengeItem,
  type ChallengeSort,
} from '@joutio/client/game'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { readServerNow } from '@/lib/realtime/server-clock'

/** Délai avant la prochaine relance d'un défi envoyé (`remindableAt` du serveur), 0 si elle est possible. */
export const remindDelay = (challenge: ChallengeItem, now: number) => (challenge.remindableAt ? Math.max(0, Date.parse(challenge.remindableAt) - now) : 0)

export type ChallengeActions = {
  accept: ReturnType<typeof useAcceptChallenge>
  decline: ReturnType<typeof useDeclineChallenge>
  cancel: ReturnType<typeof useCancelChallenge>
  remind: ReturnType<typeof useRemindChallenge>
}

/** Les défis et les salons du joueur, et ce qu'il en fait ; l'écran vient du serveur, relu sur ses signaux. */
export function useChallengeList(reading: { sort?: ChallengeSort; size?: number } = {}) {
  const screen = useChallengesScreen(reading)
  const actions: ChallengeActions = { accept: useAcceptChallenge(), decline: useDeclineChallenge(), cancel: useCancelChallenge(), remind: useRemindChallenge() }
  const first = screen.data?.pages[0]
  const sent = first?.sent ?? []
  const now = readServerNow()
  // Décompte des relances (10 min) : l'écran se re-rend toutes les 15 s tant qu'un défi envoyé attend sa relance, et
  // seulement s'il est affiché (les onglets restent montés). `useFocusEffect` plutôt que `useIsFocused` : gagner ou
  // perdre le focus ne rend pas l'écran.
  const remindPending = sent.some((challenge) => remindDelay(challenge, now) > 0)
  const [, setTick] = useState(0)
  useFocusEffect(
    useCallback(() => {
      if (!remindPending) return
      setTick((tick) => tick + 1)
      const timer = setInterval(() => setTick((tick) => tick + 1), 15_000)
      return () => clearInterval(timer)
    }, [remindPending]),
  )
  return {
    screen,
    actions,
    now,
    counts: first?.counts,
    received: contentOfPages(screen.data?.pages, (page) => page.received),
    sent,
    challengeRooms: first?.challengeRooms ?? [],
    sharedRooms: first?.sharedRooms ?? [],
  }
}

export type ChallengeList = ReturnType<typeof useChallengeList>
