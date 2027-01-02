import { countryName, countryPosition } from '@joutio/client/core/geo'
import { playerName } from '@joutio/client/player'
import type { DuelPlayerCard } from '@joutio/client/game'
import type { TopicItem } from '@joutio/client/topics'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import Animated, { Easing, Keyframe } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Avatar,
  CheckCircleIcon,
  CountdownButton,
  haptic,
  MatchmakingMap,
  PlayerName,
  RandomTopicChip,
  Text,
  tokens,
  TopBannerFrame,
  TopicChip,
  useScreenTopInset,
  useTheme,
  type MapPlayer,
} from '@/design-system'
import { formatNumber } from '@/features/topic/lib/format'
import { currentLanguage, tierKey, useT } from '@/lib/i18n'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'

/** Carte de l'adversaire trouvé avant le face-à-face : le temps de la lire, et d'annuler la partie. */
const FOUND_MS = 3000

/*
 * Adversaire trouvé (`jo-found-card` du lab) : sa carte monte en fondu à la place de la pilule de recherche. 48 : l'écart de hauteur entre la carte et la pilule.
 */
const FOUND_EASING = Easing.bezier(...tokens.motion.shutter.easing.points)
const FOUND_CARD = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 48 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: FOUND_EASING },
}).duration(tokens.motion.exit.duration)

/**
 * Mode et sujet de la partie, en haut : toutes les actions sont en bas, à portée de pouce. `null` : au hasard, pas encore tiré.
 * Sans `topic`, le panneau de l'état dit déjà le sujet, et monte jusque-là.
 */
function Chrome({ topic }: { topic?: TopicItem | null }) {
  const t = useT()
  const { colors, radius } = useTheme()
  const screenTop = useScreenTopInset()
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: tokens.space[5],
        right: tokens.space[5],
        top: screenTop + tokens.space[4],
        alignItems: 'center',
        gap: tokens.space[3],
      }}
    >
      <View style={{ paddingHorizontal: tokens.space[4], paddingVertical: tokens.space[2], borderRadius: radius.full, backgroundColor: colors.glass }}>
        <Text variant="caption" weight="600" color="muted">
          {t('mm.ranked')}
        </Text>
      </View>
      {topic && <TopicChip glass topic={topic.name} category={topic.category} official={topic.official} />}
      {topic === null && <RandomTopicChip glass />}
    </View>
  )
}

/** Panneau d'un état sans recherche en cours (personne, échec, duel abandonné). */
export function StagePanel({ children }: { children: ReactNode }) {
  const { colors, radius } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      style={{
        position: 'absolute',
        left: tokens.space[5],
        right: tokens.space[5],
        bottom: insets.bottom + tokens.space[5],
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      {children}
    </View>
  )
}

export interface MatchmakingStageProps {
  /** Sujet de la recherche en cours, `null` au hasard ; absent hors de la recherche. */
  topic?: TopicItem | null
  /** Joueurs décoratifs de la carte. */
  pins?: MapPlayer[]
  /** Adversaire trouvé : la carte file vers lui, puis le présente. */
  found?: boolean
  opponent?: DuelPlayerCard | null
  /** Panneau du bas pendant la recherche, et pendant le trajet vers l'adversaire. */
  searching?: ReactNode
  /** Le joueur ne cherchait pas sur cet écran : pendant le trajet, ce qui se passe. */
  announce?: string
  cancelling?: boolean
  onCancelMatch?: () => void
  /** Adversaire posé, et le temps d'annuler écoulé. */
  onSettled?: () => void
  children?: ReactNode
}

/** Une seule liste vide : la carte ne se redessine pas à chaque rendu. */
const NO_PINS: MapPlayer[] = []

/**
 * La scène de l'appariement : la carte du monde, la recherche, puis l'adversaire trouvé. Une seule carte pour les deux, qui file de
 * l'endroit où elle en est vers lui. Il est présenté à l'arrivée ; le temps pour annuler part une fois l'épingle posée.
 */
export function MatchmakingStage({
  topic,
  pins = NO_PINS,
  found = false,
  opponent,
  searching,
  announce,
  cancelling = false,
  onCancelMatch,
  onSettled,
  children,
}: MatchmakingStageProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const [arrived, setArrived] = useState(false)
  const [pinned, setPinned] = useState(false)
  if (!found && arrived) setArrived(false)
  if (!found && pinned) setPinned(false)
  const presented = found && arrived
  const settled = presented && pinned
  useEffect(() => {
    if (presented) haptic('light')
  }, [presented])

  // La partie annulée, le face-à-face ne vient pas.
  const settle = useEffectEvent(() => onSettled?.())
  useEffect(() => {
    if (!settled || cancelling) return
    const timer = setTimeout(() => settle(), FOUND_MS)
    return () => clearTimeout(timer)
  }, [settled, cancelling])

  const name = opponent ? playerName(opponent.player, t) : t('topic.opponent')
  const src = playerAvatar(opponent?.player)
  const tier = opponent?.rating == null ? undefined : tierOf(opponent.rating)
  const meta = [
    tier ? t(tierKey(tier)) : undefined,
    opponent?.rating == null ? undefined : formatNumber(opponent.rating),
    opponent?.country ? countryName(opponent.country, currentLanguage()) : undefined,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <MatchmakingMap
          width={width}
          height={height}
          state={found ? 'found' : 'search'}
          pins={pins}
          opponent={found ? { name, src, ...countryPosition(opponent?.country), label: opponent ? name : undefined } : undefined}
          onArrive={() => setArrived(true)}
          onPinned={() => setPinned(true)}
        />
        <Chrome topic={topic} />
        {(presented || searching || announce) && (
          // Même hauteur dans les deux états : le bouton Annuler ne bouge pas.
          <View
            style={{
              position: 'absolute',
              left: tokens.space[5],
              right: tokens.space[5],
              bottom: insets.bottom + tokens.space[8],
              alignItems: 'center',
              gap: tokens.space[4],
            }}
          >
            {presented ? (
              <>
                <Animated.View
                  entering={FOUND_CARD}
                  style={{
                    alignSelf: 'stretch',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: tokens.space[5],
                    padding: tokens.space[5],
                    borderRadius: radius.lg,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Avatar name={name} src={src} tier={tier} size="lg" decorative />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="caption" weight="600" color="correct">
                      {t('mm.found')}
                    </Text>
                    <PlayerName name={name} premium={opponent?.player.premium ?? false} />
                    <Text variant="caption" color="muted" numberOfLines={1}>
                      {meta}
                    </Text>
                  </View>
                  <CheckCircleIcon size={30} weight="fill" color={colors.correct} />
                </Animated.View>
                <View style={{ zIndex: 1, alignSelf: 'stretch', borderRadius: radius.sm, backgroundColor: colors.bg }}>
                  <CountdownButton
                    countdown={FOUND_MS}
                    running={settled}
                    full
                    size="L"
                    variant="tinted"
                    tone="destructive"
                    loading={cancelling}
                    onPress={onCancelMatch}
                  >
                    {t('mm.cancelMatch')}
                  </CountdownButton>
                </View>
              </>
            ) : announce ? (
              <View
                style={{ height: 46, justifyContent: 'center', paddingHorizontal: tokens.space[5], borderRadius: radius.full, backgroundColor: colors.accent }}
              >
                <Text variant="callout" weight="600" color="onAccent">
                  {announce}
                </Text>
              </View>
            ) : (
              searching
            )}
          </View>
        )}
        {children}
      </View>
    </TopBannerFrame>
  )
}
