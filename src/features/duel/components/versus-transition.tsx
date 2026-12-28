import { useRoomDuel, VS_DURATION_MS } from '@joutio/client/game'
import { useEffect, useState } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import { AboveSheets, VersusIntro } from '@/design-system'
import { useSessionUserId } from '@/features/auth'
import { useServerClock } from '@/lib/realtime/server-clock'
import { router } from '@/shared/navigation/router'
import { useDuelFaces } from '../hooks/use-duel-faces'
import { loadImage } from '../hooks/use-game'
import { useVersusTransition } from '../lib/versus-transition'

export function VersusTransitionHost() {
  const launched = useVersusTransition((state) => state.launched)
  return launched && <Transition key={launched.roomId} {...launched} />
}

/**
 * Le face-à-face se ferme sur l'écran en cours, sans montrer le salon. Il reste jusqu'au départ, puis ses volets s'ouvrent
 * sur l'annonce de la manche 1 ; partie annulée, adversaire absent ou préparation en échec, il se rouvre sur l'écran qui le dit.
 */
function Transition({ roomId, replace }: { roomId: string; replace: boolean }) {
  const clear = useVersusTransition((state) => state.clear)
  const markPlayed = useVersusTransition((state) => state.markPlayed)
  const playerId = useSessionUserId() ?? ''
  useServerClock()
  const released = useVersusTransition((state) => state.released)
  const [covered, setCovered] = useState(false)
  const [inPlace, setInPlace] = useState(false)
  // Rien ne se prépare pendant la fermeture des volets : le salon attend le joueur une fois le « VS » visible.
  const { destination, progress, faces } = useRoomDuel(roomId, playerId, { enter: covered, inPlace, loadImage })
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
          // La partie aura lieu : la scène tient jusqu'au départ. Sinon elle se rouvre sur ce qui l'explique.
          stays={Boolean(destination?.gameId) && released !== destination?.gameId}
          duration={VS_DURATION_MS}
          ready={destination !== null}
          progress={progress}
          onCovered={() => setCovered(true)}
          onHeld={() => setInPlace(true)}
          onComplete={clear}
        />
      </View>
    </AboveSheets>
  )
}
