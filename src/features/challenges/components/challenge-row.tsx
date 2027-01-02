import type { ChallengeItem } from '@joutio/client/game'
import { playerName } from '@joutio/client/player'
import { ChallengeListRow, toast } from '@/design-system'
import { useOpenPlayer } from '@/features/me'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { playerAvatar } from '@/shared/utils/avatar'
import { useAcceptedChallengeStore } from '../accepted-challenge'
import { remindDelay, type ChallengeActions } from '../hooks/use-challenge-list'
import { duration } from '../lib/duration'

/** Un défi : le joueur, le sujet et le délai, puis deux actions. */
export function ChallengeRow({
  challenge,
  kind,
  last,
  now,
  actions: { accept, decline, cancel, remind },
  decliningAll = false,
}: {
  challenge: ChallengeItem
  kind: 'received' | 'sent'
  last: boolean
  now: number
  actions: ChallengeActions
  /** « Tout refuser » en cours : la ligne attend sans tourner. */
  decliningAll?: boolean
}) {
  const t = useT()
  const openPlayer = useOpenPlayer()
  const follow = useAcceptedChallengeStore((state) => state.follow)
  const { challengeId, opponent, topic } = challenge
  const path = { challengeId }
  const status =
    kind === 'received'
      ? t('challenges.expiresIn', { duration: duration(Date.parse(challenge.expiresAt) - now) })
      : t('challenges.waiting', { duration: duration(now - Date.parse(challenge.issuedAt)) })
  const remindIn = remindDelay(challenge, now)
  const pendingFor = (mutation: { isPending: boolean; variables?: { path: { challengeId: string } } }) =>
    mutation.isPending && mutation.variables?.path.challengeId === challengeId
  // Accepter : le salon naît ensuite chez matchmaking ; il s'ouvre dès qu'il existe (`AcceptedChallengeRuntime`).
  const acceptChallenge = () =>
    accept.mutate({ path }, { onSuccess: () => follow(challengeId), onError: (error) => toastError(error, t('challenges.acceptError')) })
  return (
    <ChallengeListRow
      name={playerName(opponent, t)}
      premium={opponent.premium}
      onPress={opponent.guest ? undefined : openPlayer(opponent.playerId)}
      src={playerAvatar(opponent)}
      sub={`${topic.name} · ${status}`}
      last={last}
      {...(kind === 'received'
        ? {
            primary: { label: t('challenges.accept'), loading: pendingFor(accept), disabled: accept.isPending || decliningAll, onPress: acceptChallenge },
            secondary: {
              label: t('challenges.decline'),
              disabled: decline.isPending || decliningAll,
              loading: !decliningAll && pendingFor(decline),
              onPress: () => decline.mutate({ path }, { onError: (error) => toastError(error, t('challenges.declineError')) }),
            },
          }
        : {
            primaryVariant: 'tinted' as const,
            // Relance au plus toutes les 10 min (`social.md` § 6) : le décompte s'affiche dans le bouton.
            primary: {
              label: remindIn > 0 ? t('challenges.remindIn', { duration: duration(remindIn) }) : t('challenges.remind'),
              loading: pendingFor(remind),
              disabled: remindIn > 0 || remind.isPending,
              onPress: () =>
                remind.mutate(
                  { path },
                  {
                    onSuccess: () => toast.success(t('challenges.reminded')),
                    onError: (error) => toastError(error, t('challenges.remindError')),
                  },
                ),
            },
            secondary: {
              label: t('topic.cancel'),
              disabled: cancel.isPending,
              loading: pendingFor(cancel),
              onPress: () => cancel.mutate({ path }, { onError: (error) => toastError(error, t('challenges.cancelError')) }),
            },
          })}
    />
  )
}
