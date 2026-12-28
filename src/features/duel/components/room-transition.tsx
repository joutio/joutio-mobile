import { useRoomDuel } from '@joutio/client/game'
import { useEffect, useState } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import { AboveSheets, VersusIntro } from '@/design-system'
import { useSessionUserId } from '@/features/auth'
import { router } from '@/shared/navigation/router'
import { useDuelFaces } from '../hooks/use-duel-faces'
import { useVersusTransition } from '../lib/versus-transition'

/**
 * Après un appariement ou un lancement contre le robot : le face-à-face se ferme sur l'écran en cours, sans montrer le
 * salon. Il attend la partie et reste jusqu'à l'annonce de la manche 1 ; adversaire absent ou préparation en
 * échec, il se rouvre sur l'écran qui le dit.
 */
export function RoomTransition({ roomId, replace, duration }: { roomId: string; replace: boolean; duration: number }) {
  const clear = useVersusTransition((state) => state.clear)
  const markPlayed = useVersusTransition((state) => state.markPlayed)
  const playerId = useSessionUserId() ?? ''
  const [covered, setCovered] = useState(false)
  // Rien ne se prépare pendant la fermeture des volets : le salon attend le joueur une fois le « VS » visible.
  const { destination, ready, progress, faces } = useRoomDuel(roomId, playerId, { enter: covered })
  const { versus } = useDuelFaces(faces)

  useEffect(() => {
    if (!covered || !destination) return
    if (destination.gameId) {
      markPlayed(destination.gameId)
      router[replace ? 'replace' : 'push']({ pathname: '/duel/[gameId]', params: { gameId: destination.gameId } })
    } else {
      router[replace ? 'replace' : 'push']({ pathname: '/matchmaking/aborted', params: { roomId } })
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
    <AboveSheets>
      <View style={StyleSheet.absoluteFill}>
        <VersusIntro
          {...versus}
          animated
          // La partie existe : l'annonce de la manche 1 recouvrira la scène. Sinon elle se rouvre sur ce qui l'explique.
          stays={Boolean(destination?.gameId)}
          duration={duration}
          ready={ready}
          progress={progress}
          onCovered={() => setCovered(true)}
          onComplete={clear}
        />
      </View>
    </AboveSheets>
  )
}
