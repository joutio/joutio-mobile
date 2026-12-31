import type { ReactNode } from 'react'
import { View } from 'react-native'

/** Largeur d'une bulle, au plus. */
const WIDTH = 112

/** Place d'une `SpeechBubble` au-dessus d'un avatar, sans rien décaler : elle s'étend vers le milieu de l'écran. */
export function BubbleSlot({ side, children }: { side: 'me' | 'opponent'; children: ReactNode }) {
  const mine = side === 'me'
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        bottom: '100%',
        marginBottom: 6,
        width: WIDTH,
        alignItems: mine ? 'flex-start' : 'flex-end',
        [mine ? 'left' : 'right']: 0,
        zIndex: 10,
      }}
    >
      {children}
    </View>
  )
}
