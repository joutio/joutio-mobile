import { View, type StyleProp, type ViewStyle } from 'react-native'
import { ClockIcon, LightningIcon, UserPlusIcon } from '../icons'
import { PlayerName } from '../molecules/player-name'
import { Avatar } from '../atoms/avatar'
import { Text } from '../atoms/text'
import { useTheme } from '../theme/theme-provider'
import { tokens, type TierCode } from '../tokens.generated'
import { useT } from '@/lib/i18n'
import { SeatTarget } from './seat-flight'

export interface RoomPlayer {
  name: string
  premium?: boolean
  tier?: TierCode
  src?: string
  /** État sous le nom ; « Dans le salon » (présent) ou « Pas encore là » (absent) par défaut. */
  status?: string
  /** Pas encore arrivé : avatar estompé, horloge, état en gris. */
  away?: boolean
}

export interface RoomPlayersProps {
  me: RoomPlayer
  /** Absent : place libre (salon partagé sans second joueur). */
  opponent?: RoomPlayer
  style?: StyleProp<ViewStyle>
}

function Seat({ player, side }: { player: RoomPlayer; side: 'me' | 'opponent' }) {
  const t = useT()
  const { colors, radius } = useTheme()
  const away = player.away ?? false
  return (
    <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: tokens.space[3] }}>
      <View style={{ opacity: away ? 0.45 : 1 }}>
        <SeatTarget side={side} face={player}>
          <Avatar name={player.name} src={player.src} tier={player.tier} size="xxl" decorative />
        </SeatTarget>
        {/* Présence (2026-11-07, comme joutio-web) : coche verte une fois arrivé, horloge tant qu'il manque. */}
        <View
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: 28,
            height: 28,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 3,
            borderColor: colors.bg,
            backgroundColor: away ? colors.raised : colors.correct,
          }}
        >
          {away ? <ClockIcon size={14} weight="bold" color={colors.muted} /> : <LightningIcon size={14} weight="fill" color={colors.bg} />}
        </View>
      </View>
      <PlayerName name={player.name} premium={player.premium} justify="center" />
      <Text variant="caption" weight="600" color={away ? 'muted' : 'correct'} accessibilityLiveRegion="polite">
        {player.status ?? (away ? t('ds.notHereYet') : t('room.inRoom'))}
      </Text>
    </View>
  )
}

/** Face-à-face du salon : présence de chacun, place encore libre, éclair vert quand les deux sont là. */
export function RoomPlayers({ me, opponent, style }: RoomPlayersProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const ready = Boolean(opponent) && !me.away && !opponent?.away
  return (
    <View accessibilityLabel={ready ? t('room.bothHere') : undefined} style={[{ flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[3] }, style]}>
      <Seat player={me} side="me" />
      <View
        style={{
          marginTop: 30,
          width: 28,
          height: 28,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: ready ? colors.correct : colors.raised,
        }}
      >
        <LightningIcon size={14} weight="fill" color={ready ? colors.bg : colors.muted} />
      </View>
      {opponent ? (
        <Seat player={opponent} side="opponent" />
      ) : (
        <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: tokens.space[3] }}>
          <View
            style={{
              width: 88,
              height: 88,
              borderRadius: radius.full,
              borderWidth: 2,
              borderStyle: 'dashed',
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <UserPlusIcon size={30} color={colors.muted} />
          </View>
          <Text variant="headline" color="muted">
            {t('ds.waiting')}
          </Text>
          <Text variant="caption" color="muted" align="center">
            {t('ds.startsWithTwo')}
          </Text>
        </View>
      )}
    </View>
  )
}
