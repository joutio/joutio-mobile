import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { useScreenTopInset } from './top-banner'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useReducedMotion } from '../motion'
import { PlayerName } from '../molecules/player-name'
import { TitleRibbon } from '../atoms/title-ribbon'
import { Avatar } from '../atoms/avatar'
import { Badge } from '../atoms/badge'
import { Pill } from '../atoms/pill'
import { Text } from '../atoms/text'
import { useTheme } from '../theme/theme-provider'
import { IntroStage, useCovered } from './intro-stage'
import { keyframe, useHeldTimeline, type useTimeline } from '../timeline'
import { tokens, type TierCode } from '../tokens.generated'
import { currentLanguage, tierKey, translate, useT } from '@/lib/i18n'

export interface VersusPlayer {
  name: string
  premium?: boolean
  tier?: TierCode
  src?: string
  /** Titre porté, en ruban à la couleur de **son** palier. Sans titre porté : rien. */
  title?: { tier: TierCode; text: string }
  /** Elo : avec `tier`, pastille de palier « Or · 867 » comme sur Profil ; sans palier (profil en chargement), rien. */
  rating?: number
  /** Pays déjà formaté (« 🇫🇷 France »), en pastille neutre comme sur Profil. */
  country?: string
  /** Texte libre en pastille neutre (« Entraînement » contre le bot). */
  detail?: string
}

export interface VersusIntroProps {
  me: VersusPlayer
  opponent: VersusPlayer
  topic: string
  rounds: number
  animated?: boolean
  /** Durée de la séquence (`VS_DURATION_MS` ; le lab joue 4 s). */
  duration?: number
  /** Volets fermés : la page dessous peut changer. */
  onCovered?: () => void
  /** Déjà écoulé (le serveur a ouvert la fenêtre plus tôt) : la séquence reprend à cet endroit. */
  elapsedMs?: number
  /** La partie peut être dévoilée : tant que c'est faux, la scène attend au milieu de la tenue. */
  ready?: boolean
  /** Tient en place tant que c'est vrai ; à faux, elle reprend et rouvre ses volets sur ce qui est dessous. */
  stays?: boolean
  /** La scène est en place, son animation d'entrée finie. */
  onHeld?: () => void
  /** Avancée de la préparation, de 0 à 1 : l'anneau autour du « VS » paraît une fois la scène en place et s'y remplit. */
  progress?: number
  /** Durée de fermeture et d'ouverture des volets (ms), jeton `shutter` par défaut ; au-delà de 700, le disque paraît avant la jonction. */
  shutterDuration?: number
  /** Les volets commencent à se rouvrir. */
  onOpening?: () => void
  onComplete?: () => void
}

/** Ruban du titre porté à la largeur de la colonne (260 pt au plus) : un long titre est tronqué, jamais coupé par l'écran. */
function WornTitle({ title }: { title: NonNullable<VersusPlayer['title']> }) {
  const [width, setWidth] = useState(220)
  return (
    <View onLayout={(event) => setWidth(Math.min(event.nativeEvent.layout.width, 260))} style={{ alignSelf: 'stretch', alignItems: 'center' }}>
      <TitleRibbon tier={title.tier} text={title.text} width={width} style={{ alignSelf: 'center' }} />
    </View>
  )
}

function Player({ player, side, t }: { player: VersusPlayer; side: 'top' | 'bottom'; t: ReturnType<typeof useTimeline> }) {
  const tr = useT()
  const insets = useSafeAreaInsets()
  const screenTop = useScreenTopInset()
  const top = side === 'top'
  const content = useAnimatedStyle(() => {
    const stops = top
      ? ([
          [0.07, 0],
          [0.2, 1],
          [0.62, 1],
          [0.74, 0],
        ] as const)
      : ([
          [0.1, 0],
          [0.23, 1],
          [0.59, 1],
          [0.71, 0],
        ] as const)
    const shown = keyframe(t.value, stops)
    return { opacity: shown, transform: [{ translateX: (1 - shown) * (top ? -1.1 : 1.1) * 300 }] }
  })
  return (
    <Animated.View
      style={[
        // Pile verticale centrée dans la place libre : de la zone sûre au disque « VS » en haut, du disque à la zone sûre
        // en bas.
        {
          position: 'absolute',
          left: tokens.space[6],
          right: tokens.space[6],
          alignItems: 'center',
          justifyContent: 'center',
          gap: tokens.space[3],
        },
        top ? { top: screenTop + tokens.space[3], bottom: 54 } : { top: 54, bottom: insets.bottom + tokens.space[3] },
        content,
      ]}
    >
      <Avatar name={player.name} src={player.src} tier={player.tier} size="xxl" decorative />
      <View style={{ alignSelf: 'stretch', alignItems: 'center' }}>
        <PlayerName name={player.name} premium={player.premium} badgeSize={22} variant="title2" weight="700" justify="center" />
      </View>
      {player.title && <WornTitle title={player.title} />}
      {(player.rating !== undefined || player.country || player.detail) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3], justifyContent: 'center' }}>
          {player.rating !== undefined && player.tier && (
            <Badge variant="tier" tier={player.tier}>
              {tr('common.dotPair', { a: tr(tierKey(player.tier)), b: player.rating })}
            </Badge>
          )}
          {player.country && <Pill>{player.country}</Pill>}
          {player.detail && <Pill>{player.detail}</Pill>}
        </View>
      )}
    </Animated.View>
  )
}

/** Remplissage de l'anneau : assez lent pour se voir quand la préparation est instantanée, fini avant le repli du disque. */
const FILL_MS = 1000
/** Scène qui reste : l'anneau se remplit vite, son départ est à l'heure du serveur. */
const STAYS_FILL_MS = 400

/** Halo du palier ; sans palier (profil en chargement) : halo gris neutre, jamais l'accent doré. */
function useGlow(player: VersusPlayer) {
  const { colors } = useTheme()
  return player.tier ? tokens.tier[player.tier].hex : colors.muted
}

/**
 * Face-à-face plein écran avant la première manche, et transition vers elle : les volets se ferment sur la page en cours
 * (le salon), qui reste visible jusque-là, puis se rouvrent sur la partie.
 */
export function VersusIntro({ me, opponent, topic, rounds, animated = false, duration = 4000, elapsedMs, ready = true, stays = false, onHeld, progress, shutterDuration = tokens.motion.shutter.duration, onCovered, onOpening, onComplete }: VersusIntroProps) {
  const { colors } = useTheme()
  const reduced = useReducedMotion()
  // La hauteur est la sienne, pas celle de la fenêtre : une bannière en tête la réduit, et les volets la suivent.
  const window = useWindowDimensions()
  const [height, setHeight] = useState(window.height)
  // État tenu : volets fermés, joueurs, VS et puce visibles (≈ 45 % de la séquence).
  // Les volets ne s'ouvrent qu'une fois l'anneau allé au bout.
  const [filled, setFilled] = useState(false)
  // Une scène qui a tenu n'attend plus son anneau pour repartir : il finit pendant le repli, sans retarder l'ouverture.
  const [stayed] = useState(stays)
  const full = stayed || progress === undefined || filled
  const { t, held, waiting } = useHeldTimeline({ duration, elapsedMs, animated: animated && !reduced, held: 0.45, ready: ready && full, stays, onComplete })

  const join = useCallback(() => onCovered?.(), [onCovered])
  // Animations réduites : la scène est en place d'emblée.
  const inPlace = reduced || held
  const announce = useRef(onHeld)
  useEffect(() => {
    announce.current = onHeld
  })
  useEffect(() => {
    if (inPlace) announce.current?.()
  }, [inPlace])

  const shutter = shutterDuration / duration
  const myGlow = useGlow(me)
  const opponentGlow = useGlow(opponent)
  // Le fond ne masque le dessous qu'une fois les volets joints, et jusqu'à ce qu'ils s'ouvrent.
  const cover = useAnimatedStyle(() => ({ opacity: t.value >= shutter && t.value < 0.7401 ? 1 : 0 }))
  useCovered(t, shutter, join)
  useCovered(t, 0.74, onOpening)

  return (
    <View
      accessible
      accessibilityLabel={translate(currentLanguage(), 'ds.versusA11y', { me: me.name, opponent: opponent.name, topic, rounds })}
      style={StyleSheet.absoluteFill}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      pointerEvents="none"
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }, cover]} />
      <IntroStage
        t={t}
        shutter={shutter}
        height={height}
        // La jauge ne part qu'une fois les joueurs et le « VS » arrivés.
        progress={inPlace ? progress : undefined}
        onFilled={setFilled}
        fill={stays ? STAYS_FILL_MS : FILL_MS}
        waiting={waiting && !ready}
        topGlow={myGlow}
        bottomGlow={opponentGlow}
        top={<Player player={me} side="top" t={t} />}
        bottom={<Player player={opponent} side="bottom" t={t} />}
        mark={
          <Text variant="title2" weight="700" color="onAccent">
            VS
          </Text>
        }
      />
    </View>
  )
}
