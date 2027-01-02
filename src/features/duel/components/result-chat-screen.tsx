import { resultRecap } from '@joutio/client/chat'
import { playerName } from '@joutio/client/player'
import { useResultScreen } from '@joutio/client/game'
import { useLocalSearchParams } from 'expo-router'
import { ChatScreen } from '@/features/chat'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/** Le même chat après la partie, poussé sur le résultat. */
export function ResultChatScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>()
  const t = useT()
  const { data } = useResultScreen(gameId)
  if (!data?.chat) return null
  return (
    <ChatScreen
      place={{ gameId }}
      chat={data.chat}
      playerId={data.me.player.playerId}
      names={{ me: playerName(data.me.player, t), opponent: data.opponent ? playerName(data.opponent.player, t) : t('topic.opponent') }}
      recap={resultRecap(data, t)}
      back={t('pending.result')}
      onBack={() => router.back()}
    />
  )
}
