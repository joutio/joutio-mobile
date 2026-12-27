import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedReaction, useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { keyframe } from '../timeline'

export interface IntroStageProps {
  /** Position dans la séquence, de 0 à 1 (`@keyframes jo-versus-*` du lab). */
  t: SharedValue<number>
  height: number
  /** Couleur du halo de chaque volet (palier du joueur, gris neutre en chargement) ; sans valeur, pas de halo. */
  topGlow?: string
  bottomGlow?: string
  /** Contenu des volets : les joueurs du face-à-face ; vide pour la recherche. */
  top?: ReactNode
  bottom?: ReactNode
  /** Au centre du disque : « VS » ou la loupe. */
  mark: ReactNode
  /** Sous le disque. */
  chip: ReactNode
}

/** Signale la jonction des volets, une fois. */
export function useCovered(t: SharedValue<number>, onCovered?: () => void) {
  useAnimatedReaction(
    () => t.value >= 0.11,
    (covered, before) => {
      if (covered && !before && onCovered) scheduleOnRN(onCovered)
    },
    [onCovered],
  )
}

function Panel({ side, t, height, glow, children }: { side: 'top' | 'bottom'; t: SharedValue<number>; height: number; glow?: string; children?: ReactNode }) {
  const { colors } = useTheme()
  const top = side === 'top'
  const panel = useAnimatedStyle(() => {
    const y = keyframe(t.value, [
      [0, 1],
      [0.11, 0],
      [0.74, 0],
      [0.85, 1],
    ])
    return { transform: [{ translateY: (top ? -1 : 1) * y * height }] }
  })
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, right: 0, height, overflow: 'hidden', backgroundColor: top ? colors.surface : colors.bg },
        top ? { top: 0 } : { bottom: 0 },
        panel,
      ]}
    >
      {glow && (
        <View
          style={[StyleSheet.absoluteFill, { experimental_backgroundImage: `radial-gradient(circle at ${top ? '10% 90%' : '90% 10%'}, ${alpha(glow, 0.2)}, transparent 65%)` }]}
        />
      )}
      {children}
    </Animated.View>
  )
}

/** Scène commune de `VersusIntro` et `SearchIntro` : volets, couture, disque, anneau et pastille, sur le même minutage. */
export function IntroStage({ t, height, topGlow, bottomGlow, top, bottom, mark, chip }: IntroStageProps) {
  const { colors, radius } = useTheme()
  const seam = useAnimatedStyle(() => ({
    opacity: keyframe(t.value, [
      [0.14, 1],
      [0.24, 0],
      [0.64, 0],
      [0.7, 1],
    ]),
    transform: [
      {
        scaleX: keyframe(t.value, [
          [0.09, 0],
          [0.14, 1],
          [0.7, 1],
          [0.75, 0],
        ]),
      },
    ],
  }))
  const disc = useAnimatedStyle(() => {
    const scale = keyframe(t.value, [
      [0.18, 0],
      [0.26, 1.12],
      [0.3, 1],
      [0.58, 1],
      [0.62, 1.12],
      [0.7, 0],
    ])
    const rotate = keyframe(t.value, [
      [0.18, -90],
      [0.26, 0],
      [0.62, 0],
      [0.7, 90],
    ])
    const opacity = keyframe(t.value, [
      [0.18, 0],
      [0.26, 1],
      [0.62, 1],
      [0.7, 0],
    ])
    return { opacity, transform: [{ scale }, { rotate: `${rotate}deg` }] }
  })
  const ring = useAnimatedStyle(() => ({
    opacity: keyframe(t.value, [
      [0.25, 0],
      [0.27, 0.7],
      [0.42, 0],
      [0.59, 0],
      [0.61, 0.7],
      [0.7, 0],
    ]),
    transform: [
      {
        scale: keyframe(t.value, [
          [0.25, 0.8],
          [0.42, 2.4],
          [0.59, 2.4],
          [0.7, 0.8],
        ]),
      },
    ],
  }))
  const below = useAnimatedStyle(() => {
    const shown = keyframe(t.value, [
      [0.28, 0],
      [0.36, 1],
      [0.54, 1],
      [0.6, 0],
    ])
    return { opacity: shown, transform: [{ translateY: (1 - shown) * 12 }] }
  })
  return (
    <>
      <Panel side="top" t={t} height={height / 2} glow={topGlow}>
        {top}
      </Panel>
      <Panel side="bottom" t={t} height={height / 2} glow={bottomGlow}>
        {bottom}
      </Panel>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: height / 2 - 1, height: 2, backgroundColor: colors.accent }, seam]} />
      <View style={{ position: 'absolute', top: height / 2 - 38, left: '50%', marginLeft: -38, width: 76, height: 76 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: radius.full, borderWidth: 2, borderColor: colors.accent }, ring]} />
        <Animated.View
          style={[
            { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.accent, boxShadow: `0 0 0 8px ${alpha(colors.accent, 0.15)}` },
            disc,
          ]}
        >
          {mark}
        </Animated.View>
      </View>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: height / 2 + 54, alignItems: 'center' }, below]}>{chip}</Animated.View>
    </>
  )
}
