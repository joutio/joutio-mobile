import { usePathname } from 'expo-router'
import { View } from 'react-native'
import { usePlayerRef } from '@joutio/client/profile'
import { opponentIdOf, useAcceptInvitation, useDeclineInvitations, useIncomingRematch } from '@joutio/client/rooms'
import { useTopic } from '@joutio/client/topics'
import { RematchPrompt, toast, tokens, useTheme, useToastStore } from '@/design-system'
import { usePlayerIdentity } from '@/features/me'
import { router } from '@/shared/navigation/router'
import { userAvatar } from '@/shared/utils/avatar'
import { topicName } from '@/shared/utils/topic-name'
import { useSecondsUntil } from '../lib/countdown'
import { useT } from '@/lib/i18n'
import { useSessionUserId } from '@/features/auth'

/**
 * Revanche reçue (`useIncomingRematch` : salle `INVITED` d'origine `REMATCH`, parmi les salles du joueur `rooms-by-player`) :
 * `RematchPrompt` sur un voile. Jamais pendant un duel (écrans immersifs, toasts suspendus) : la demande attend la fin
 * s'il reste du temps. Accepter ouvre la salle (même `roomId`) ; refuser, ou laisser filer l'échéance du serveur, ferme
 * la proposition.
 */
export function IncomingRematch() {
  const t = useT()
  const { colors } = useTheme()
  const identity = usePlayerIdentity()
  const immersive = useToastStore((state) => state.suspended > 0)
  const me = useSessionUserId()
  const request = useIncomingRematch(me).data
  const seconds = useSecondsUntil(request?.expiresAt)
  const pathname = usePathname()
  const accept = useAcceptInvitation()
  const decline = useDeclineInvitations(me)
  const opponent = usePlayerRef(request ? opponentIdOf(request, me) : null).data
  const topicResource = useTopic(request?.topicId).data

  if (!request || immersive || seconds <= 0) return null
  const topic = topicName(topicResource?.names)
  const onAccept = () => {
    accept.mutate({ roomId: request.roomId }, { onError: () => toast.error(t('mobile.rematch.unavailable')) })
    // Revanche acceptée depuis le résultat : la salle remplace la partie précédente, Quitter ne ramène pas à
    // l'ancien résultat (2026-11-16).
    const navigate = /^\/(duel|result)\//.test(pathname) ? router.replace : router.push
    navigate({
      pathname: '/room/[roomId]',
      params: { roomId: request.roomId, topicId: request.topicId, topicName: topic, category: topicResource?.category ?? '' },
    })
  }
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
        name={opponent?.pseudonym ?? t('topic.opponent')}
        premium={identity.premium(opponent)}
        src={userAvatar(opponent ?? undefined)}
        topic={topic}
        seconds={seconds}
        accepting={accept.isPending}
        declining={decline.isPending}
        onAccept={onAccept}
        onDecline={() => decline.mutate([request.roomId], { onError: () => toast.error(t('challenges.declineError')) })}
      />
    </View>
  )
}
