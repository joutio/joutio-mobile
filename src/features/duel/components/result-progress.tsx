import PagerView from '@expo/ui/community/pager-view'
import { useState, type ReactNode } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import { PageDots, tokens, usePagerPosition, useTheme } from '@/design-system'

/** Mesures de la zone de progression (`resultat.md` § 4) : marges, écarts, titre de la maîtrise, points. */
const PROGRESS = {
  padding: tokens.space[7],
  gap: tokens.space[5] + tokens.space[2],
  divider: 1,
  title: 36,
  dots: 22,
  ringStacked: 130,
  ringMin: 96,
  ringMax: 170,
}
/** Écran court : marges et écart des points resserrés, pour que le bloc du rang tienne entier. */
const SHORT_PROGRESS = { padding: tokens.space[3], dots: 10 }

/** Hauteur d'une vue, suivie au redimensionnement ; 0 avant la première mesure. */
function useHeight() {
  const [height, setHeight] = useState(0)
  const onLayout = (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height)
  return [height, onLayout] as const
}

interface ResultProgressProps {
  /** Écran court (`resultat.md` § 4 bis). */
  compact: boolean
  rank: ReactNode
  /** La maîtrise, avec le diamètre d'anneau que la place laisse. */
  mastery: (size: number) => ReactNode
}

/**
 * Le rang et la maîtrise, selon la place réelle : l'un sous l'autre si les deux tiennent avec un anneau d'au moins
 * 130 pt, sinon une page chacun, à balayer. L'anneau prend la place qui reste, de 96 à 170 pt.
 */
export function ResultProgress({ compact, rank, mastery }: ResultProgressProps) {
  const { colors } = useTheme()
  const [zone, onZoneLayout] = useHeight()
  const [rankHeight, onRankLayout] = useHeight()
  const [page, setPage] = useState(0)
  const { position, onPageScroll } = usePagerPosition(page)

  const measured = zone > 0 && rankHeight > 0
  const room = zone - PROGRESS.padding - rankHeight - 2 * PROGRESS.gap - PROGRESS.divider - PROGRESS.title
  const paged = !measured || room < PROGRESS.ringStacked
  const { padding, dots } = compact ? SHORT_PROGRESS : PROGRESS
  const free = paged ? zone - padding - dots - PROGRESS.title : room
  const size = Math.round(Math.min(PROGRESS.ringMax, Math.max(PROGRESS.ringMin, free)))

  const ranked = (
    <View style={{ alignSelf: 'stretch' }} onLayout={onRankLayout}>
      {rank}
    </View>
  )

  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: PROGRESS.gap, paddingVertical: padding / 2 }} onLayout={onZoneLayout}>
      {paged ? (
        <View style={{ flex: 1, gap: compact ? tokens.space[2] : tokens.space[5] }}>
          {/* Pleine largeur (la gouttière est reprise dans chaque page) : le bloc est centré, les points restent en bas. */}
          <PagerView
            style={{ flex: 1, marginHorizontal: -tokens.space[5] }}
            initialPage={page}
            offscreenPageLimit={1}
            onPageScroll={onPageScroll}
            onPageSelected={(event) => setPage(event.nativeEvent.position)}
          >
            {[ranked, measured && mastery(size)].map((block, index) => (
              <View key={index} style={{ flex: 1, justifyContent: 'center', paddingHorizontal: tokens.space[5] }}>
                {block}
              </View>
            ))}
          </PagerView>
          <PageDots count={2} index={page} position={position} style={{ alignSelf: 'center' }} />
        </View>
      ) : (
        <>
          {ranked}
          <View style={{ height: PROGRESS.divider, marginHorizontal: tokens.space[8], backgroundColor: colors.border }} />
          {mastery(size)}
        </>
      )}
    </View>
  )
}
