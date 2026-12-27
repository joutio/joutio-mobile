import { Image } from 'expo-image'
import { ANSWER_REVEAL_STAGGER_MS } from '@joutio/client/game'
import { useEffect, useState, type ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, Keyframe, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { useReducedMotion } from '../motion'
import { Text } from '../atoms/text'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { AnswerCard, type AnswerCardProps } from '../molecules/answer-card'

const BASE_MS = tokens.motion.base.duration
const [X1, Y1, X2, Y2] = tokens.motion.base.easing.type === 'bezier' ? tokens.motion.base.easing.points : [0.32, 0.72, 0, 1]
const EASE = Easing.bezier(X1, Y1, X2, Y2)
/** Sous cette hauteur de bloc, la liste passe en 2 × 2 (container query `jo-question-short` : 519 px au plus). */
const SHORT_HEIGHT = 519
/** Image d'une question : ratio de réserve avant chargement (5:4), 370 pt de large au plus (`max-w-[370px]` du lab). */
const IMAGE_RATIO = 5 / 4
const IMAGE_MAX_WIDTH = 370

/** `@keyframes` du lab, rejouées à l'identique (durée et easing `base`). */
const FADE = new Keyframe({ 0: { opacity: 0 }, 100: { opacity: 1, easing: EASE } }).duration(BASE_MS)
const RISE = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 16 }, { scale: 0.98 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: EASE },
}).duration(BASE_MS)
/**
 * Place d'une réponse, réservée dès l'énoncé (comme le lab, où les cartes sont là mais invisibles pendant le temps de
 * lecture) : l'image ne bouge pas quand les réponses arrivent. `jo-answer-in` : montée de 32 et fondu, décalés de
 * `ANSWER_REVEAL_STAGGER_MS` par carte. Une carte se clique dès qu'elle est à l'écran (à mi-entrée, comme le lab), sans
 * attendre les suivantes : le chrono ne part qu'à la fin de l'apparition (`timerRunning`).
 */
function AnswerSlot({ index, shown, play, flex, children }: { index: number; shown: boolean; play: boolean; flex: boolean; children: ReactNode }) {
  const progress = useSharedValue(shown ? 1 : 0)
  const [active, setActive] = useState(shown)
  useEffect(() => {
    if (!shown) {
      progress.value = 0
      setActive(false)
      return
    }
    if (!play) {
      progress.value = 1
      setActive(true)
      return
    }
    progress.value = withDelay(index * ANSWER_REVEAL_STAGGER_MS, withTiming(1, { duration: BASE_MS, easing: EASE, reduceMotion: ReduceMotion.Never }))
    const timer = setTimeout(() => setActive(true), index * ANSWER_REVEAL_STAGGER_MS + BASE_MS / 2)
    return () => clearTimeout(timer)
  }, [shown, play, index, progress])
  const style = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateY: (1 - progress.value) * 32 }] }))
  return (
    <Animated.View
      pointerEvents={active ? 'auto' : 'none'}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!shown}
      style={[flex && { flex: 1 }, style]}
    >
      {children}
    </Animated.View>
  )
}

export interface QuestionBlockProps {
  text: string
  /** Sujet et avancement, par exemple « Rois de France · question 4 sur 7 ». */
  meta?: string
  image?: string
  /** Description de l'image pour les lecteurs d'écran ; vide : image décorative, ignorée. */
  imageAlt?: string
  /** Réponses : leur place est réservée dès l'énoncé, même avant leur apparition. */
  answers?: readonly (AnswerCardProps & { key: string })[]
  /**
   * Réponses visibles. Faux pendant le temps de lecture (fenêtre serveur `shownAt` → `revealAt`, l'équivalent du
   * `--jo-question-read` du lab) : invisibles et inactives, à leur place ; vrai : elles apparaissent une à une.
   */
  answersShown?: boolean
  /** `auto` : 2 × 2 avec une image ou quand la hauteur manque, liste sinon. */
  layout?: 'auto' | '2x2' | '4x1'
  details?: boolean
  /** Couleur du fond derrière les cartes, peinte dans leurs encoches (défaut : fond de l'écran). */
  notchColor?: string
  /** Joue l'apparition de l'énoncé et des réponses. */
  animated?: boolean
  style?: StyleProp<ViewStyle>
}

/**
 * Énoncé et réponses d'une manche (`QuestionBlock` du lab), à la taille de son parent qui doit avoir une hauteur.
 * Chaque composante a sa zone dédiée (2026-11-10) : méta (toujours en tête du bloc, 2026-12-25), énoncé (deux lignes réservées avec une image, qu'il en
 * fasse une ou deux), image (tout l'espace restant, contenue à son ratio réel, 370 pt au plus) puis réponses (hauteur
 * propre). L'énoncé est toujours affiché en entier : c'est l'image qui rétrécit (jusqu'à disparaître) si la place manque, elle ne déborde jamais sur l'énoncé ni sous les réponses. Sans image,
 * l'énoncé est centré dans l'espace au-dessus des réponses.
 */
export function QuestionBlock({
  text,
  meta,
  image,
  imageAlt = '',
  answers,
  answersShown = true,
  layout = 'auto',
  details,
  notchColor,
  animated = false,
  style,
}: QuestionBlockProps) {
  const { colors, radius } = useTheme()
  const reduced = useReducedMotion()
  // Hauteur du bloc : le lab dimensionne en `cqh` (container query sur `.jo-question`) ; ici, mesurée.
  const [height, setHeight] = useState(0)
  const play = animated && !reduced
  const short = height > 0 && height <= SHORT_HEIGHT
  const grid = layout === '2x2' || (layout === 'auto' && (Boolean(image) || short))
  // `min-h-[max(18cqh,72px)]` en 2 × 2, `min-h-[max(12cqh,64px)]` en liste.
  const cardMin = grid ? Math.max(height * 0.18, 72) : Math.max(height * 0.12, 64)
  const count = answers?.length ?? 0
  // Image contenue dans sa zone à son ratio réel (2026-11-15 : plus de rognage), 370 pt de large au plus ; 5:4 en
  // réserve tant qu'elle n'est pas chargée.
  const [zone, setZone] = useState({ width: 0, height: 0 })
  const [loaded, setLoaded] = useState<{ image: string; ratio: number } | null>(null)
  const ratio = loaded && loaded.image === image ? loaded.ratio : IMAGE_RATIO
  const imageWidth = Math.max(0, Math.min(zone.width, IMAGE_MAX_WIDTH, zone.height * ratio))
  const imageBox = { width: imageWidth, height: imageWidth / ratio }

  const card = ({ key, ...answer }: AnswerCardProps & { key: string }, index: number, inRow: boolean) => (
    <AnswerSlot key={key} index={index} shown={answersShown} play={play} flex={inRow}>
      <AnswerCard details={details} notchColor={notchColor} {...answer} style={[{ minHeight: cardMin }, inRow && { flex: 1 }, answer.style]} />
    </AnswerSlot>
  )
  const rows = grid && answers ? [answers.slice(0, 2), answers.slice(2)].filter((row) => row.length > 0) : []

  return (
    <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)} style={[{ flex: 1, gap: tokens.space[5] }, style]}>
      <View style={{ flex: 1, minHeight: 0, gap: tokens.space[4] }}>
        {/* Repère fixe en tête du bloc, juste sous la barre du haut : seul ce qui suit occupe la place restante. */}
        {meta && (
          <Animated.View entering={play ? FADE : undefined} style={{ flexShrink: 0 }}>
            <Text variant="caption" weight="600" color="muted" align="center" numberOfLines={1}>
              {meta}
            </Text>
          </Animated.View>
        )}
        <View style={{ flex: 1, minHeight: 0, gap: image ? tokens.space[4] : 0 }}>
          {/* Centrage de l'énoncé sans image par deux cales : trop long, il déborde vers le bas, jamais sur le repère. */}
          {!image && <View style={{ flex: 1 }} />}
          {/* Zone de l'énoncé : deux lignes réservées avec une image (une ligne ne remonte pas l'image), plus si besoin. */}
          <Animated.View
            entering={play ? RISE : undefined}
            // Priorité à l'énoncé : jamais réduit ni tronqué, seule l'image cède de la place (`flexShrink: 0`).
            style={image ? { flexShrink: 0, minHeight: tokens.typography.question.lineHeight * 2, justifyContent: 'center' } : { flexShrink: 0 }}
          >
            <Text variant="question" align="center" accessibilityRole="header" textBreakStrategy="balanced" android_hyphenationFrequency="normal">
              {text}
            </Text>
          </Animated.View>
          {image && (
            // Rangée `minmax(0, 1fr)` : zone dédiée de l'image, qui s'y contient à son ratio et y est centrée. La boîte est
            // calculée depuis la zone mesurée : `height: 100%` + `aspectRatio` en déduisait une largeur plus grande que
            // l'écran dès que la zone était haute (image débordant sur les côtés, ratio cassé par `maxWidth`, 2026-11-10).
            <View
              onLayout={(event) => setZone({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
              style={{ flex: 1, minHeight: 0, alignSelf: 'stretch', justifyContent: 'center', alignItems: 'center', marginTop: tokens.space[2] }}
            >
              {/* Boîte montée seulement une fois sa taille connue : créée à 0 × 0 au centre de la zone, l'animation d'entrée
                  (Android) la faisait grandir depuis ce point, image décalée en bas à droite (2026-11-15). Rendue aussi
                  après la mesure du bloc : au premier layout, Android (Glide) décodait l'image à une taille provisoire,
                  gardée en cache par taille, et la première page de la revue restait floue (2026-11-07). */}
              {height > 0 && imageBox.width > 0 && (
                <Animated.View entering={play ? FADE : undefined} style={imageBox}>
                  <Image
                    source={{ uri: image }}
                    recyclingKey={image}
                    allowDownscaling={false}
                    // La boîte a le ratio réel de l'image : rien n'est rogné, aucune bande, coins arrondis sur l'image.
                    contentFit="contain"
                    onLoad={(event) => {
                      const { width, height: sourceHeight } = event.source
                      if (image && width > 0 && sourceHeight > 0) setLoaded({ image, ratio: width / sourceHeight })
                    }}
                    // Préchargée à la création de la partie (`usePrefetchQuestionImages`) : lue depuis le cache.
                    cachePolicy="memory-disk"
                    transition={0}
                    accessibilityIgnoresInvertColors
                    accessible={imageAlt !== ''}
                    accessibilityRole={imageAlt !== '' ? 'image' : undefined}
                    accessibilityLabel={imageAlt !== '' ? imageAlt : undefined}
                    style={[StyleSheet.absoluteFill, { borderRadius: radius.xl, borderWidth: HAIRLINE, borderColor: colors.border }]}
                  />
                </Animated.View>
              )}
            </View>
          )}
          {!image && <View style={{ flex: 1 }} />}
        </View>
      </View>
      {count > 0 && answers && (
        <View style={{ gap: grid ? tokens.space[3] : tokens.space[4] }}>
          {grid
            ? rows.map((row, rowIndex) => (
                // `auto-rows-fr` : les deux cartes d'une rangée ont la même hauteur.
                <View key={rowIndex} style={{ flexDirection: 'row', alignItems: 'stretch', gap: tokens.space[3] }}>
                  {row.map((answer, index) => card(answer, rowIndex * 2 + index, true))}
                </View>
              ))
            : answers.map((answer, index) => card(answer, index, false))}
        </View>
      )}
    </View>
  )
}
