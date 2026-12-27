import { useRoomDuel } from '@joutio/client/game'
import { useEffect, useState } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import { VersusIntro } from '@/design-system'
import { useSessionUserId } from '@/features/auth'
import { openRoom } from '@/features/play/lib/open-room'
import { router } from '@/shared/navigation/router'
import { useDuelFaces } from '../hooks/use-duel-faces'
import { useVersusTransition } from '../lib/versus-transition'

/**
 * Après un appariement ou un lancement contre le robot : le face-à-face se ferme sur l'écran en cours, sans montrer le
 * salon. Il attend la partie, puis s'ouvre sur elle ; adversaire absent ou préparation en échec, sur le salon.
 */
export function RoomTransition({ roomId, replace, duration }: { roomId: string; replace: boolean; duration: number }) {
  const clear = useVersusTransition((state) => state.clear)
  const markPlayed = useVersusTransition((state) => state.markPlayed)
  const playerId = useSessionUserId() ?? ''
  const { destination, ready, faces } = useRoomDuel(roomId, playerId)
  const { versus } = useDuelFaces(faces)
  const [covered, setCovered] = useState(false)

  useEffect(() => {
    if (!covered || !destination) return
    if (destination.gameId) {
      markPlayed(destination.gameId)
      router[replace ? 'replace' : 'push']({ pathname: '/duel/[gameId]', params: { gameId: destination.gameId } })
    } else {
      openRoom(roomId, replace)
    }
  }, [covered, destination, roomId, replace, markPlayed])

  // Retour Android pendant la transition : la partie ne s'ouvre pas de force.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      clear()
      return false
    })
    return () => back.remove()
  }, [clear])

  return (
    <View style={StyleSheet.absoluteFill}>
      <VersusIntro {...versus} animated duration={duration} ready={ready} onCovered={() => setCovered(true)} onComplete={clear} />
    </View>
  )
}
