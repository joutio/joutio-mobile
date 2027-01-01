import { categoryKey, tierKey } from '@joutio/client/core/i18n'
import { Image } from 'expo-image'
import { useState } from 'react'
import { StyleSheet, View, type ViewStyle } from 'react-native'
import { useT } from '@/lib/i18n'
import { Avatar } from '../atoms/avatar'
import { Badge } from '../atoms/badge'
import { CategoryIcon } from '../atoms/category-icon'
import { Pill } from '../atoms/pill'
import { Stat } from '../atoms/stat'
import { Text } from '../atoms/text'
import { TimerRing } from '../atoms/timer-ring'
import { StarIcon } from '../icons'
import { alpha } from '../theme/color'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens, type CategoryCode, type TierCode } from '../tokens.generated'
import { TopicName } from './topic-name'

/** Le sujet que le joueur a choisi. */
type ChosenTopic = {
  topic: string
  category: CategoryCode
  /** Bannière du sujet. Absente : son pictogramme, puis la couleur et l'icône de l'univers. */
  banner?: string
  pictogram?: string
  /** Sujet de l'équipe : badge officiel après son nom. */
  official?: boolean
}

/** Sans `topic`, le sujet est au hasard : il n'est tiré qu'au début de la partie, la carte n'en montre donc rien. */
type RandomTopic = { [Key in keyof ChosenTopic]?: undefined }

export type SeekerCardProps = (ChosenTopic | RandomTopic) & {
  name: string
  src?: string
  tier: TierCode
  rating: number
  /** Pays déjà formaté (« 🇫🇷 France ») ; absent si le joueur ne l'affiche pas. */
  country?: string
  /** Titre porté (« Alchimiste ») ; absent s'il n'en porte pas. */
  title?: string
  /** Sa part de victoires, déjà composée (« 58 % »). */
  wins: string
  /** Ses parties jouées, tous sujets, déjà composées (« 1 204 »). */
  games: string
  /** Elo gagné en cas de victoire. */
  stake: number
  /** Secondes avant la fin de sa recherche. Absentes : il est partant, sans décompte. */
  seconds?: number
  /** Durée d'une recherche, pour l'anneau. */
  total?: number
  /** Bonus d'XP de cette partie, déjà composé (« XP +50 % »). */
  bonus?: string
}

/** Au-delà, le nom passe au corps inférieur : deux lignes en montrent davantage. */
const LONG_TOPIC = 40

const UNIVERSES = Object.keys(tokens.category) as CategoryCode[]

/** Mur du sujet au hasard : tous les univers, répétés au-delà du bas de l'image pour s'y fondre comme une photo. */
const WALL = Array.from({ length: 5 }, (_, row) => Array.from({ length: 6 }, (_cell, column) => UNIVERSES[(row * 6 + column) % UNIVERSES.length]!))

const CELL: ViewStyle = { borderRadius: 0, backgroundColor: 'transparent', paddingVertical: 0 }

/**
 * Un joueur qui cherche un adversaire, en deux parties. En haut, à quoi on joue, comme l'en-tête de la fiche sujet :
 * l'image franche, fondue au pied, l'univers et le nom dessus. Dessous, contre qui, dans un bloc d'un autre ton : le joueur,
 * puis ses chiffres et l'Elo à gagner. La taille vient de `SwipeDeck` ; sur un écran court, seul le haut cède de la hauteur.
 */
export function SeekerCard({
  name,
  src,
  tier,
  rating,
  country,
  title,
  topic,
  category,
  banner,
  pictogram,
  official = false,
  wins,
  games,
  stake,
  seconds,
  total = 60,
  bonus,
}: SeekerCardProps) {
  const t = useT()
  const { colors, radius, categoryColor } = useTheme()
  const [failed, setFailed] = useState<readonly string[]>([])
  const image = [banner, pictogram].find((url): url is string => Boolean(url) && !failed.includes(url as string))
  // Pastille de l'en-tête : le voile des boutons posés sur une image, elle se lit sur toute bannière.
  const headerPill: ViewStyle = {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: tokens.space[4],
    borderRadius: radius.full,
    backgroundColor: colors.mediaScrim,
  }
  return (
    <View style={{ flex: 1, overflow: 'hidden', borderRadius: radius.xl, backgroundColor: colors.bg }}>
      <View style={{ flex: 1, minHeight: 0, justifyContent: 'space-between', gap: tokens.space[3], padding: tokens.space[5] }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            StyleSheet.absoluteFill,
            { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
            category && !image ? { backgroundColor: categoryColor(category) } : undefined,
          ]}
        >
          {image ? (
            <Image source={{ uri: image }} contentFit="cover" style={StyleSheet.absoluteFill} onError={() => setFailed((list) => [...list, image])} />
          ) : category ? (
            <CategoryIcon category={category} size={88} weight="fill" color={colors.onAccent} style={{ marginBottom: 64, opacity: 0.8 }} />
          ) : (
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
              {WALL.map((row, index) => (
                <View key={index} style={{ flexDirection: 'row' }}>
                  {row.map((universe, column) => (
                    <View
                      key={column}
                      style={{ flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: categoryColor(universe) }}
                    >
                      <CategoryIcon category={universe} size={26} weight="fill" color={colors.onAccent} style={{ opacity: 0.8 }} />
                    </View>
                  ))}
                </View>
              ))}
            </View>
          )}
        </View>
        {/*
          Les deux fondus de la fiche sujet (`ParallaxScreen`), vers le même fond de page. Celui du bas est doublé sur sa moitié
          basse et dépasse l'image d'un point : il arrive en douceur, sans arrêt net. Sur un simple aplat, celui du haut ne
          ferait qu'une bande.
        */}
        {(image !== undefined || !category) && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 80,
              experimental_backgroundImage: `linear-gradient(to bottom, ${alpha(colors.bg, 0.8)}, ${alpha(colors.bg, 0)})`,
            }}
          />
        )}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: -1,
            experimental_backgroundImage: `linear-gradient(to top, ${colors.bg}, ${alpha(colors.bg, 0.4)}, ${alpha(colors.bg, 0)})`,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: -1,
            height: '50%',
            experimental_backgroundImage: `linear-gradient(to top, ${colors.bg}, ${alpha(colors.bg, 0)})`,
          }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {bonus && (
            <View style={headerPill}>
              <StarIcon size={16} weight="fill" color={colors.accent} />
              <Text variant="callout" weight="600" color="onMedia">
                {bonus}
              </Text>
            </View>
          )}
          {seconds !== undefined && (
            <View style={[headerPill, { marginLeft: 'auto' }]}>
              <TimerRing seconds={seconds} total={total} color={colors.onMedia} />
              <Text variant="callout" weight="600" color="onMedia" style={{ fontVariant: ['tabular-nums'] }}>
                {seconds} s
              </Text>
            </View>
          )}
        </View>
        <View style={{ gap: tokens.space[2] }}>
          {topic !== undefined && category ? (
            <>
              <Pill category={category}>{t(categoryKey(category))}</Pill>
              <TopicName
                title={topic}
                official={official}
                badgeSize={22}
                align="left"
                {...(topic.length > LONG_TOPIC ? { variant: 'title2', leading: 1.15 } : { variant: 'title1', leading: 1.1 })}
              />
            </>
          ) : (
            <>
              <Text variant="title1">{t('ds.randomTopic')}</Text>
              <Text variant="callout">{t('ds.randomTopicText')}</Text>
            </>
          )}
        </View>
      </View>
      <View style={{ marginHorizontal: tokens.space[4], marginBottom: tokens.space[4], borderRadius: radius.lg, backgroundColor: colors.surface }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[5], padding: tokens.space[4] }}>
          <Avatar name={name} src={src} tier={tier} size="xxl" decorative />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="title2" numberOfLines={1}>
              {name}
            </Text>
            {title && (
              <Text variant="callout" color="muted" numberOfLines={1}>
                {title}
              </Text>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[3], marginTop: tokens.space[3] }}>
              <Badge variant="tier" tier={tier}>
                {`${t(tierKey(tier))} · ${rating}`}
              </Badge>
              {country && <Pill style={{ flexShrink: 1 }}>{country}</Pill>}
            </View>
          </View>
        </View>
        <View style={{ flexDirection: 'row', paddingVertical: tokens.space[4], borderTopWidth: HAIRLINE, borderTopColor: colors.border }}>
          <Stat style={CELL} label={t('profile.wins')} value={wins} compact />
          <Stat style={[CELL, { borderLeftWidth: HAIRLINE, borderLeftColor: colors.border }]} label={t('profile.games')} value={games} compact />
          <Stat style={[CELL, { borderLeftWidth: HAIRLINE, borderLeftColor: colors.border }]} label={t('ds.eloToWin')} value={`+${stake}`} tone="up" compact />
        </View>
      </View>
      {/* Filet au-dessus de la bannière, qui le couvrirait. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border }]} />
    </View>
  )
}
