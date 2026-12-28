import { Arena, SWOOSH_DURATION_MS, useDuelScreen, VS_DURATION_MS } from '@joutio/client/game'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { AboveSheets, VersusIntro } from '@/design-system'
import { readServerNow, useServerClock } from '@/lib/realtime/server-clock'
import { router } from '@/shared/navigation/router'
import { useDuelFaces } from '../hooks/use-duel-faces'
import { RoomTransition } from './room-transition'
import { useVersusTransition } from '../lib/versus-transition'

const DURATION_MS = VS_DURATION_MS + SWOOSH_DURATION_MS

export function VersusTransitionHost() {
  const gameId = useVersusTransition((state) => state.gameId)
  const launched = useVersusTransition((state) => state.launched)
  if (launched) return <RoomTransition key={launched.roomId} {...launched} duration={DURATION_MS} />
  return gameId && <Transition key={gameId} gameId={gameId} />
}

/** Le salon reste visible tant que la partie se lit, puis jusqu'à la fermeture des volets ; l'arène se pose derrière. */
function Transition({ gameId }: { gameId: string }) {
  const clear = useVersusTransition((state) => state.clear)
  useServerClock()
  const screen = useDuelScreen(gameId)
  const { versus } = useDuelFaces(screen.data ?? null)
  const state = screen.data?.state
  const scene = state && new Arena(state).sceneAt(readServerNow())
  // Temps déjà écoulé, figé à la première scène connue : la séquence reprend à l'instant du serveur.
  const [start, setStart] = useState<{ elapsed: number | null } | null>(null)
  if (start === null && scene && scene.kind !== 'waiting') {
    const elapsed = scene.kind === 'vs' ? scene.elapsedMs : scene.kind === 'swoosh' ? VS_DURATION_MS + scene.elapsedMs : null
    setStart({ elapsed })
  }

  const open = () => router.replace({ pathname: '/duel/[gameId]', params: { gameId } })
  // Partie illisible ou face-à-face déjà passé : l'arène directement.
  const skip = screen.isError || (start !== null && start.elapsed === null)
  useEffect(() => {
    if (!skip) return
    open()
    clear()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skip])

  if (skip || start === null || start.elapsed === null) return null
  return (
    <AboveSheets>
      <View style={StyleSheet.absoluteFill}>
        <VersusIntro {...versus} animated stays progress={1} duration={DURATION_MS} elapsedMs={start.elapsed} onCovered={open} />
      </View>
    </AboveSheets>
  )
}
