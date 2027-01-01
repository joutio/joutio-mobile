import { useState, type ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { RoundDots, type RoundResult } from '../atoms/round-dots'
import { ClockIcon, LightningIcon } from '../icons'
import { Avatar } from '../atoms/avatar'
import { BubbleSlot } from '../molecules/bubble-slot'
import { PlayerLink, PlayerName } from '../molecules/player-name'
import type { MatchOutcome } from '../molecules/match-row'
import { glyphLine, Text } from '../atoms/text'
import { TopicChip } from '../molecules/topic-chip'
import { useTheme, type ThemeColors } from '../theme/theme-provider'
import { tokens, type CategoryCode, type TierCode } from '../tokens.generated'
import { t, useT } from '@/lib/i18n'

/** Éclair 24 pt et deux gaps de 8 pt entre les scores (`.jo-result-score` du lab : `(100cqw − 40px) / 3.6`). */
const SCORE_CHROME = 40
/** Largeur de deux scores à 3 chiffres, en fois la taille de police : 6 × 0,6 em. */
const SCORE_EM = 3.6

type Tone = keyof ThemeColors
const OUTCOMES = (): Record<MatchOutcome, { label: string; tone: Tone; me: Tone; opponent: Tone }> => ({
  win: { label: t('ds.win'), tone: 'accentInk', me: 'correct', opponent: 'wrong' },
  loss: { label: t('ds.loss'), tone: 'text', me: 'wrong', opponent: 'correct' },
  draw: { label: t('ds.draw'), tone: 'text', me: 'text', opponent: 'text' },
  forfeit: { label: t('ds.forfeit'), tone: 'muted', me: 'muted', opponent: 'muted' },
})

export interface ResultPlayer {
  name: string
  src?: string
  tier?: TierCode
  score: number
  /** Résultat de chaque manche. */
  streak: readonly RoundResult[]
  /** `PremiumBadge` après le pseudonyme. */
  premium?: boolean
  /** Encore sur le résultat, ou parti. Absent : présence non suivie (robot). */
  here?: boolean
  /** `SpeechBubble` posée au-dessus de l'avatar, sans rien décaler. */
  bubble?: ReactNode
  /** Avatar et pseudonyme ouvrent la fiche du joueur. */
  onOpen?: () => void
}

export interface ResultHeaderProps {
  outcome: MatchOutcome
  /** Sujet et univers sous l'issue. Absents sur un écran court ; très court, la barre du haut les porte. */
  topic?: string
  category?: CategoryCode
  /** Sujet de l'équipe : badge officiel après son nom. */
  official?: boolean
  me: ResultPlayer
  opponent: ResultPlayer
  /** `display: 'contents'` : l'écran espace lui-même l'issue et le face-à-face. */
  style?: StyleProp<ViewStyle>
}

/** Le sujet laisse de chaque côté la place d'un avatar, comme au lab. */
const TOPIC_MAX_WIDTH = '60%'

/** Avatar, présence du salon en plus petit, et bulle. */
function PlayerAvatar({ player, side }: { player: ResultPlayer; side: 'me' | 'opponent' }) {
  const t = useT()
  const { colors, radius } = useTheme()
  return (
    <View>
      <PlayerLink onOpen={player.onOpen} name={player.name}>
        <Avatar name={player.name} src={player.src} tier={player.tier} size="xl" decorative />
      </PlayerLink>
      {player.here !== undefined && (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={t(player.here ? 'result.opponentHere' : 'result.opponentGone', { name: player.name })}
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: 24,
            height: 24,
            borderRadius: radius.full,
            borderWidth: 2,
            borderColor: colors.bg,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: player.here ? colors.correct : colors.raised,
          }}
        >
          {player.here ? <LightningIcon size={12} weight="fill" color={colors.bg} /> : <ClockIcon size={12} weight="bold" color={colors.muted} />}
        </View>
      )}
      {player.bubble && <BubbleSlot side={side}>{player.bubble}</BubbleSlot>}
    </View>
  )
}

function PlayerLabel({ player }: { player: ResultPlayer }) {
  return (
    <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: tokens.space[2] }}>
      <PlayerLink onOpen={player.onOpen} name={player.name} style={{ maxWidth: '100%' }}>
        <PlayerName name={player.name} premium={player.premium} justify="center" />
      </PlayerLink>
      <RoundDots results={player.streak} size={10} style={{ marginTop: tokens.space[2] }} />
    </View>
  )
}

/**
 * Issue, sujet, avatars, scores et manches de chaque joueur. Les scores réservent la place de 3 chiffres, calés
 * contre leur avatar ; leur taille suit la colonne centrale (48 pt au plus).
 */
export function ResultHeader({ outcome, topic, category, official, me, opponent, style }: ResultHeaderProps) {
  const t = useT()
  const { colors } = useTheme()
  const tones = OUTCOMES()[outcome]
  const [center, setCenter] = useState(0)
  // Une seule taille pour les deux scores, comme `.jo-result-score` du lab : `min(48px, (colonne − 40px) / 3.6)`
  // (éclair 24 pt + deux gaps de 8 pt, deux scores de 3 chiffres à 0,6 em). Avant la mesure, la place est tenue à la
  // taille du token mais les scores restent invisibles : affichés puis rétrécis, ils sautaient à l'ouverture (2026-11-15).
  const max = tokens.typography.numericLarge.fontSize
  const size = center > 0 ? Math.min(max, (center - SCORE_CHROME) / SCORE_EM) : max
  const scoreStyle = { fontSize: size, lineHeight: glyphLine(size), opacity: center > 0 ? 1 : 0 }
  return (
    <View style={[{ alignSelf: 'stretch', gap: tokens.space[5] }, style]}>
      <View style={{ alignItems: 'center', gap: tokens.space[4] }}>
        <Text variant="hero" color={tones.tone} accessibilityRole="header">
          {tones.label}
        </Text>
        {topic && category && <TopicChip topic={topic} category={category} official={official} style={{ maxWidth: TOPIC_MAX_WIDTH }} />}
      </View>
      <View style={{ alignSelf: 'stretch', gap: tokens.space[5] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[4] }}>
          <PlayerAvatar player={me} side="me" />
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('ds.scoreA11y', { mine: me.score, theirs: opponent.score })}
            onLayout={(event) => setCenter(event.nativeEvent.layout.width)}
            style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] }}
          >
            {/* La mise en page réserve 3 chiffres : le texte ne grossit pas avec Dynamic Type, il déborderait. */}
            <Text variant="numericLarge" color={tones.me} maxFontSizeMultiplier={1} numberOfLines={1} style={[scoreStyle, { flex: 1, textAlign: 'left' }]}>
              {me.score}
            </Text>
            <LightningIcon size={24} weight="fill" color={colors.accentInk} />
            <Text
              variant="numericLarge"
              color={tones.opponent}
              maxFontSizeMultiplier={1}
              numberOfLines={1}
              style={[scoreStyle, { flex: 1, textAlign: 'right' }]}
            >
              {opponent.score}
            </Text>
          </View>
          <PlayerAvatar player={opponent} side="opponent" />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[3] }}>
          <PlayerLabel player={me} />
          <Text variant="caption" weight="600" color="muted" style={{ paddingTop: tokens.space[2] }}>
            vs
          </Text>
          <PlayerLabel player={opponent} />
        </View>
      </View>
    </View>
  )
}
