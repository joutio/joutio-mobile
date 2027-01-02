import { roomRecap } from '@joutio/client/chat'
import { playerName } from '@joutio/client/player'
import { opponentPlaceOf, roomRefusalOf, useRoomScreen } from '@joutio/client/game'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useRef } from 'react'
import { useSessionUserId } from '@/features/auth'
import { ChatScreen } from '@/features/chat'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/** Le chat avant la partie, poussé sur le salon. */
export function RoomChatScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>()
  const t = useT()
  const playerId = useSessionUserId() ?? ''
  const { data: room, error } = useRoomScreen(roomId)
  // Plus personne à qui parler, ou la partie part : le chat se ferme, et le salon, qui retrouve le focus, prend la suite.
  const over = (room !== undefined && !room.chat) || (error !== null && roomRefusalOf(error.type) === 'GONE')
  const closed = useRef(false)
  useEffect(() => {
    if (!over || closed.current) return
    closed.current = true
    router.back()
  }, [over])
  if (!room?.chat) return null
  const nameOf = (id: string | undefined) => {
    const card = room.players.find(({ player }) => player.playerId === id)
    return card && playerName(card.player, t)
  }
  return (
    <ChatScreen
      place={{ roomId }}
      chat={room.chat}
      playerId={playerId}
      names={{ me: nameOf(playerId) ?? '', opponent: nameOf(opponentPlaceOf(room.state, playerId)?.playerId) ?? t('topic.opponent') }}
      recap={roomRecap(room, t)}
      back={t('room.title')}
      onBack={() => router.back()}
    />
  )
}
