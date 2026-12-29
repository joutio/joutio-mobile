import { Image } from 'expo-image'
import { useState } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { CategoryIcon } from '../atoms/category-icon'
import { CountBadge } from '../atoms/count-badge'
import { useTheme } from '../theme/theme-provider'
import { tokens, type CategoryCode } from '../tokens.generated'
import { PressableScale } from '../atoms/pressable-scale'
import { TopicName } from './topic-name'
import { useT } from '@/lib/i18n'

/** Côté du visuel (`--jo-space-11`, 80 px). */
export const TOPIC_TILE_VISUAL = tokens.space[11]
/** Hauteur réservée au titre : deux lignes `callout`. */
export const TOPIC_TILE_TITLE_HEIGHT = tokens.typography.callout.lineHeight * 2

export interface TopicTileProps {
  title: string
  /** Sujet éditorial de Joutio (`OfficialBadge` après le nom) ; obligatoire : chaque sujet affiché dit s'il l'est. */
  official: boolean
  category: CategoryCode
  /** Pictogramme carré du sujet : premier choix. */
  pictogram?: string
  /** Bannière du sujet (celle de `TopicCard`), recadrée au carré : second choix. URL ou actif local. */
  image?: string | number
  onPress?: () => void
  /** Questions à traiter, sur le coin du visuel : staff seulement. Absente à 0, « 9+ » au-delà de 9. */
  badge?: number
  /** Signalements du sujet à traiter, sur l'autre coin, en rouge : staff seulement. Même règle de compte. */
  reports?: number
  style?: StyleProp<ViewStyle>
}

/**
 * Sujet compact (`design/specs/components/contenu.md`) : visuel carré, puis deux lignes réservées au titre. Repli du
 * visuel : pictogramme, sinon bannière recadrée au carré, sinon couleur et icône de l'univers. Une source qui échoue
 * passe à la suivante.
 *
 * Deux couches dans un cadre arrondi sans fond (2026-11-12, comme le lab) : la couleur d'univers **en retrait d'un
 * point**, rayon réduit d'autant, puis l'image, seule à toucher le bord. La couleur se voit à travers un pictogramme
 * détouré, jamais dans l'anticrénelage de l'arrondi (liseré aux coins en thème sombre). Sans image, elle remplit le cadre.
 */
export function TopicTile({ title, official, category, pictogram, image, badge = 0, reports = 0, onPress, style }: TopicTileProps) {
  const t = useT()
  const { colors, radius, categoryColor } = useTheme()
  const [failed, setFailed] = useState<readonly (string | number)[]>([])
  const source = [pictogram, image].find((url): url is string | number => url !== undefined && url !== '' && !failed.includes(url))
  const box = { width: TOPIC_TILE_VISUAL, height: TOPIC_TILE_VISUAL, borderRadius: radius.md }
  return (
    <PressableScale
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[title, badge > 0 && t('ds.toHandle', { count: badge }), reports > 0 && t(reports > 1 ? 'ds.topicReportsMany' : 'ds.topicReportsOne', { count: reports })].filter(Boolean).join(', ')}
      disabled={!onPress}
      pressedScale={0.98}
      onPress={onPress}
      style={[{ alignItems: 'center', gap: tokens.space[3] }, style]}
    >
      <View style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
        <View
          style={{
            position: 'absolute',
            inset: source !== undefined ? 1 : 0,
            borderRadius: source !== undefined ? radius.md - 1 : radius.md,
            backgroundColor: categoryColor(category),
          }}
        />
        {source !== undefined ? (
          <Image
            key={source}
            source={typeof source === 'number' ? source : { uri: source }}
            contentFit="cover"
            style={[box, { position: 'absolute', top: 0, left: 0 }]}
            transition={tokens.motion.micro.duration}
            onError={() => setFailed((list) => [...list, source])}
          />
        ) : (
          <CategoryIcon category={category} size={28} weight="fill" color={colors.onAccent} />
        )}
        <CountBadge count={reports} tone="wrong" outlined style={{ position: 'absolute', top: -tokens.space[3], left: -tokens.space[3] }} />
        <CountBadge count={badge} outlined style={{ position: 'absolute', top: -tokens.space[3], right: -tokens.space[3] }} />
      </View>
      <View style={{ alignSelf: 'stretch', minHeight: TOPIC_TILE_TITLE_HEIGHT }}>
        <TopicName title={title} official={official} />
      </View>
    </PressableScale>
  )
}
