import { useEffect, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'
import { alpha } from '../theme/color'
import { useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import { EXIT, keyframe, SHUTTER } from '../timeline'
import { tokens } from '../tokens.generated'

export interface IntroStageProps {
  /** Position dans la séquence, de 0 à 1 (`@keyframes jo-versus-*` du lab). */
  t: SharedValue<number>
  /** Part de la séquence que dure chaque mouvement des volets. */
  shutter: number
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
  /** Les deux volets en `surface` : sans halo pour les distinguer, celui du bas se confondrait avec la page. */
  plain?: boolean
  /** La scène a dû attendre (page ou partie pas encore prête) : un anneau se remplit autour du disque, de 0 à 1. */
  progress?: number
  /** Durée de remplissage de l'anneau (ms). */
  fill?: number
  /** La scène attend encore : un anneau pulse autour du disque. */
  waiting?: boolean
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const RING = 2 * Math.PI * 42

/** L'attente : l'anneau avance avec ce qui se charge, depuis zéro à son apparition. */
function Progress({ value, duration }: { value: number; duration: number }) {
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  const shown = useSharedValue(0)
  useEffect(() => {
    shown.value = withTiming(value, { duration: reduced ? 0 : duration, easing: SHUTTER, reduceMotion: ReduceMotion.Never })
  }, [shown, value, duration, reduced])
  const arc = useAnimatedProps(() => ({ strokeDashoffset: RING * (1 - shown.value) }))
  return (
    <Svg width={92} height={92} style={{ position: 'absolute', top: -8, left: -8, transform: [{ rotate: '-90deg' }] }}>
      <AnimatedCircle cx={46} cy={46} r={42} fill="none" stroke={colors.accent} strokeWidth={4} strokeLinecap="round" strokeDasharray={RING} animatedProps={arc} />
    </Svg>
  )
}

/** L'attente : un anneau qui s'élargit et s'efface, sans fin. Sous mouvement réduit, il reste invisible. */
function Pulse({ height }: { height: number }) {
  const { colors, radius } = useTheme()
  const progress = useSharedValue(1)
  useEffect(() => {
    progress.value = 0
    progress.value = withRepeat(withTiming(1, { duration: 1200, easing: Easing.out(Easing.ease) }), -1)
  }, [progress])
  const style = useAnimatedStyle(() => ({ opacity: 0.7 * (1 - progress.value), transform: [{ scale: 1 + 1.4 * progress.value }] }))
  return (
    <Animated.View
      style={[{ position: 'absolute', top: height / 2 - 38, left: '50%', marginLeft: -38, width: 76, height: 76, borderRadius: radius.full, borderWidth: 2, borderColor: colors.accent }, style]}
    />
  )
}

/** Signale la jonction des volets, une fois. */
export function useCovered(t: SharedValue<number>, shutter: number, onCovered?: () => void) {
  useAnimatedReaction(
    () => t.value >= shutter,
    (covered, before) => {
      if (covered && !before && onCovered) scheduleOnRN(onCovered)
    },
    [onCovered, shutter],
  )
}

function Panel({ side, t, shutter, height, glow, plain, children }: { side: 'top' | 'bottom'; t: SharedValue<number>; shutter: number; height: number; glow?: string; plain?: boolean; children?: ReactNode }) {
  const { colors } = useTheme()
  const top = side === 'top'
  const panel = useAnimatedStyle(() => {
    const y = keyframe(t.value, [
      [0, 1, SHUTTER],
      [shutter, 0],
      [0.74, 0, EXIT],
      [0.74 + shutter, 1],
    ])
    return { transform: [{ translateY: (top ? -1 : 1) * y * height }] }
  })
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, right: 0, height, overflow: 'hidden', backgroundColor: top || plain ? colors.surface : colors.bg },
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
export function IntroStage({ t, shutter, height, topGlow, bottomGlow, top, bottom, mark, chip, plain, progress, fill = tokens.motion.exit.duration, waiting }: IntroStageProps) {
  const { colors, radius } = useTheme()
  const seam = useAnimatedStyle(() => ({
    opacity: keyframe(t.value, [
      [shutter + 0.02, 1],
      [0.24, 0],
      [0.64, 0],
      [0.7, 1],
    ]),
    transform: [
      {
        scaleX: keyframe(t.value, [
          [shutter - 0.02, 0],
          [shutter + 0.02, 1],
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
      <Panel side="top" t={t} shutter={shutter} height={height / 2} glow={topGlow} plain={plain}>
        {top}
      </Panel>
      <Panel side="bottom" t={t} shutter={shutter} height={height / 2} glow={bottomGlow} plain={plain}>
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
          {/* Dans le disque : il apparaît, se replie et disparaît avec lui. */}
          {progress !== undefined && <Progress value={progress} duration={fill} />}
        </Animated.View>
      </View>
      {waiting && <Pulse height={height} />}
      {/* Au-dessus de tout anneau. */}
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: height / 2 + 54, alignItems: 'center' }, below]}>{chip}</Animated.View>
    </>
  )
}
