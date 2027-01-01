import PagerView from '@expo/ui/community/pager-view'
import { useState } from 'react'
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import { MasteryRing, type MasteryRingProps } from '../atoms/mastery-ring'
import { PageDots, usePagerPosition } from '../atoms/page-dots'
import { EloSummary, type EloSummaryProps } from '../molecules/elo-summary'
import { tokens } from '../tokens.generated'

export interface ResultProgressProps {
  rank: Omit<EloSummaryProps, 'compact' | 'style'>
  mastery: Omit<MasteryRingProps, 'size' | 'style'>
  style?: StyleProp<ViewStyle>
}

/** Anneau : la place qui reste sous son titre (interligne et écart compris), dans ces bornes. */
const RING = { title: 38, min: 72, max: 148 }

/** Hauteur d'une vue, suivie au redimensionnement ; 0 avant la première mesure. */
function useHeight() {
  const [height, setHeight] = useState(0)
  const onLayout = (event: LayoutChangeEvent) => setHeight(Math.round(event.nativeEvent.layout.height))
  return [height, onLayout] as const
}

/**
 * Ce que le duel a fait gagner ou perdre : le rang, puis la maîtrise du sujet, toujours une page chacun à balayer,
 * quelle que soit la taille de l'écran. Le rang est centré ; la maîtrise commence à la même hauteur, pour que les deux
 * titres ne bougent pas au balayage. Prend la hauteur du rang, sans vide autour ; si l'écran la réduit, l'Elo passe en
 * petit.
 */
export function ResultProgress({ rank, mastery, style }: ResultProgressProps) {
  const [page, setPage] = useState(0)
  const { position, onPageScroll } = usePagerPosition(page)
  const [height, onZoneLayout] = useHeight()
  const [rankHeight, onRankLayout] = useHeight()
  // Le rang en grand, invisible : sa hauteur est celle qu'on demande, et dit si elle est accordée.
  const [wanted, onProbeLayout] = useHeight()
  const measured = height > 0 && rankHeight > 0
  const top = Math.max(0, Math.round((height - rankHeight) / 2))
  const ring = Math.min(RING.max, Math.max(RING.min, height - top - RING.title))
  const pageStyle = { flex: 1, paddingTop: top, paddingHorizontal: tokens.space[5] }

  return (
    <View style={[{ alignSelf: 'stretch', flexShrink: 1, minHeight: 0, gap: tokens.space[6] }, style]}>
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        onLayout={onProbeLayout}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 }}
      >
        <EloSummary {...rank} />
      </View>
      <View onLayout={onZoneLayout} style={{ height: wanted, flexShrink: 1, minHeight: 0, opacity: measured ? 1 : 0 }}>
        {/* Pleine largeur : la gouttière de l'écran est reprise dans chaque page. */}
        <PagerView
          style={{ flex: 1, marginHorizontal: -tokens.space[5] }}
          initialPage={0}
          offscreenPageLimit={1}
          onPageScroll={onPageScroll}
          onPageSelected={(event) => setPage(event.nativeEvent.position)}
        >
          <View key="rank" style={pageStyle}>
            <View onLayout={onRankLayout}>
              <EloSummary {...rank} compact={height < wanted} />
            </View>
          </View>
          <View key="mastery" style={[pageStyle, { overflow: 'hidden' }]}>
            {measured && <MasteryRing {...mastery} size={ring} />}
          </View>
        </PagerView>
      </View>
      <PageDots count={2} index={page} position={position} style={{ alignSelf: 'center' }} />
    </View>
  )
}
