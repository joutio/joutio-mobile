import { useAcceptChallenge, useDeclineChallenge } from '@joutio/client/game'
import { useShellScreen } from '@joutio/client/home'
import { View } from 'react-native'
import { RematchPrompt, tokens, useTheme, useToastStore } from '@/design-system'
import { useAcceptedChallengeStore } from '@/features/challenges/accepted-challenge'
import { useT } from '@/lib/i18n'
import { playerAvatar } from '@/shared/utils/avatar'
import { useSecondsUntil } from '../lib/countdown'
import { toastError } from '@/lib/errors'

/**
 * Revanche reçue (`ShellScreen.incomingRematch`, défi reçu lancé depuis une partie) : `RematchPrompt` sur un voile.
 * Jamais pendant un duel (écrans immersifs, toasts suspendus) : la demande attend la fin s'il reste du temps. Accepter
 * suit le défi jusqu'à son salon (`AcceptedChallengeRuntime`) ; refuser, ou laisser filer l'échéance, ferme la
 * proposition.
 */
export function IncomingRematch() {
  const t = useT()
  const { colors } = useTheme()
  const immersive = useToastStore((state) => state.suspended > 0)
  const request = useShellScreen().data?.incomingRematch
  const seconds = useSecondsUntil(request?.expiresAt)
  const accept = useAcceptChallenge()
  const decline = useDeclineChallenge()
  const follow = useAcceptedChallengeStore((state) => state.follow)

  if (!request || immersive || seconds <= 0) return null
  const path = { challengeId: request.challengeId }
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'center',
        paddingHorizontal: tokens.space[5],
        backgroundColor: colors.scrim,
        zIndex: 50,
      }}
    >
      <RematchPrompt
        name={request.challenger.pseudonym}
        premium={request.challenger.premium}
        src={playerAvatar(request.challenger)}
        topic={request.topic.name}
        category={request.topic.category}
        pictogram={request.topic.pictogramUrl ?? undefined}
        official={request.topic.official}
        seconds={seconds}
        accepting={accept.isPending}
        declining={decline.isPending}
        onAccept={() =>
          accept.mutate({ path }, { onSuccess: () => follow(request.challengeId), onError: (error) => toastError(error, t('mobile.rematch.unavailable')) })
        }
        onDecline={() => decline.mutate({ path }, { onError: (error) => toastError(error, t('challenges.declineError')) })}
      />
    </View>
  )
}
