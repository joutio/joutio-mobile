import { countdownOf, useAcceptedChallenge, useIssueChallenge, useSentChallenge, type ChallengeItem } from '@joutio/client/game'
import { useEffect, useRef, useState } from 'react'
import { toast } from '@/design-system'
import { useServerNow } from '@/features/play/lib/countdown'
import { showQuotaDialog } from '@/features/challenges/lib/quota'
import { t } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { toastError } from '@/lib/errors'

export type RematchState = 'idle' | 'pending' | 'refused'

/**
 * Revanche depuis le résultat ([défis](docs/api/parties.md#défis)) : un défi lancé avec la partie d'origine, suivi dans
 * l'écran Défis. Il attend dans `sent` (son échéance vient du serveur) ; accepté, il passe dans `accepted` et le salon
 * s'ouvre dès `ROOM_OPENED`. Sorti de `sent` sans être accepté, il a été refusé, ou il a expiré si son échéance est
 * passée.
 */
export function useRematchRequest({ opponentId, topicId, gameId }: { opponentId: string | null; topicId: string; gameId: string }) {
  const issue = useIssueChallenge()
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [refused, setRefused] = useState(false)
  const sent = useSentChallenge(challengeId)
  const accepted = useAcceptedChallenge(challengeId)
  const now = useServerNow()
  // Le défi tel qu'il attendait, gardé pour juger de sa fin quand il quitte `sent`.
  const waiting = useRef<ChallengeItem | null>(null)
  if (sent) waiting.current = sent

  useEffect(() => {
    if (!challengeId) return
    if (accepted?.status === 'ROOM_OPENED' && accepted.roomId) {
      setChallengeId(null)
      router.replace({ pathname: '/room/[roomId]', params: { roomId: accepted.roomId } })
    } else if (accepted?.status === 'FAILED') {
      setChallengeId(null)
      toast.error(t('mobile.rematch.unavailable'))
    } else if (!sent && !accepted && waiting.current) {
      const expired = Date.parse(waiting.current.expiresAt) <= now
      waiting.current = null
      setChallengeId(null)
      if (expired) toast.info(t('result.rematchNoAnswer'), { description: t('result.rematchNoAnswerText') })
      else {
        setRefused(true)
        toast.info(t('result.rematchRefused'))
      }
    }
  }, [challengeId, sent, accepted, now])

  const state: RematchState = refused ? 'refused' : challengeId || issue.isPending ? 'pending' : 'idle'
  const send = () => {
    if (state !== 'idle' || !opponentId) return
    issue.mutate(
      { body: { topicId, opponentId, gameId } },
      {
        onSuccess: ({ challengeId: issued }) => setChallengeId(issued),
        onError: (error) => showQuotaDialog(error) || toastError(error, t('result.rematchError')),
      },
    )
  }
  return { state, countdown: countdownOf(sent?.expiresAt, now, t), send, sending: issue.isPending }
}
