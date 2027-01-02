import { LinearGradient } from 'expo-linear-gradient'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { formatNumber, t, useT } from '@/lib/i18n'
import { Button } from '../atoms/button'
import { END_ROW_HEIGHT, EndRow } from '../atoms/end-row'
import { PressableScale } from '../atoms/pressable-scale'
import { Spinner } from '../atoms/spinner'
import { Text } from '../atoms/text'
import { CaretDownIcon, CaretUpIcon, CloudSlashIcon, LightningIcon } from '../icons'
import { LoadMoreZone, useInsideLoadMore, useLoadMoreAction, useLoadMoreBusy } from '../lib/load-more-zone'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'

export type FeedFooterState = 'more' | 'loading' | 'error' | 'end'

export interface FeedFooterProps {
  state: FeedFooterState
  /** Pages affichées : la fin n'apparaît qu'après au moins une page tirée en plus (`pages > 1`). */
  pages: number
  /** Éléments pas encore chargés. Absent : seulement « Tire pour voir la suite ». */
  remaining?: number
  onLoadMore?: () => void
  onRetry?: () => void
  /** Message de fin de liste. */
  endLabel?: string
  style?: StyleProp<ViewStyle>
}

/**
 * Pied d'une liste paginée, dans le flux. Ses quatre états ont la même hauteur : la liste ne saute pas de l'un à l'autre, et les éléments
 * déjà chargés restent visibles quand la page suivante échoue. La suite se charge en tirant la liste (`DragToLoadMore`, dont la pastille
 * native se pose sur l'annonce et l'efface) ; l'annonce reste un bouton, pour le toucher et les lecteurs d'écran.
 */
export function FeedFooter({ state, pages, remaining = 0, onLoadMore, onRetry, endLabel = t('ds.allSeen'), style }: FeedFooterProps) {
  // Sous `DragToLoadMore`, le chargement se voit dans la pastille : l'annonce garde sa place au lieu de passer à une roue.
  const pulling = useInsideLoadMore()
  const requestLoad = useLoadMoreAction()
  if (state === 'end' && pages <= 1) return null
  const left = remaining > 0 ? t('ds.remaining', { count: formatNumber(remaining) }) : undefined
  return (
    <View style={style}>
      {state === 'end' ? (
        <End label={endLabel} />
      ) : state === 'error' ? (
        <LoadMoreZone>
          <Failed onRetry={requestLoad ?? onRetry} />
        </LoadMoreZone>
      ) : pulling ? (
        <LoadMoreZone>
          <PullHint left={left} onLoadMore={requestLoad ?? onLoadMore} />
        </LoadMoreZone>
      ) : state === 'loading' ? (
        <Loading />
      ) : (
        <EndRow label={left ?? t('ds.loadMore')} icon={CaretDownIcon} onPress={onLoadMore} />
      )}
    </View>
  )
}

/** Annonce de la suite, et ce qui reste ; s'efface sous la traction. */
function PullHint({ left, onLoadMore }: { left?: string; onLoadMore?: () => void }) {
  const t = useT()
  const { colors } = useTheme()
  const busy = useLoadMoreBusy()
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={busy ? t('ds.loadingMore') : left ? t('ds.loadMoreRemaining', { remaining: left }) : t('ds.loadMore')}
      accessibilityHint={t('ds.pullHint')}
      accessibilityState={{ busy }}
      onPress={onLoadMore}
      style={{ minHeight: END_ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' }}
    >
      <CaretUpIcon size={16} weight="bold" color={colors.muted} />
      <Text variant="callout" weight="600">
        {t('ds.pullMore')}
      </Text>
      {left && (
        <Text variant="caption" color="muted">
          {left}
        </Text>
      )}
    </PressableScale>
  )
}

function Loading() {
  const t = useT()
  const { colors } = useTheme()
  return (
    <View
      accessible
      accessibilityLabel={t('ds.loadingMore')}
      accessibilityLiveRegion="polite"
      accessibilityState={{ busy: true }}
      style={{ minHeight: END_ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' }}
    >
      <Spinner size={20} color={colors.muted} />
    </View>
  )
}

function Failed({ onRetry }: { onRetry?: () => void }) {
  const t = useT()
  const { colors, radius } = useTheme()
  return (
    <View
      accessibilityRole="alert"
      style={{
        minHeight: END_ROW_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.space[4],
        paddingVertical: tokens.space[3],
        paddingLeft: tokens.space[3],
        paddingRight: tokens.space[4],
        borderRadius: radius.lg,
        backgroundColor: colors.raised,
      }}
    >
      <View
        style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: alpha(colors.wrong, 0.16) }}
      >
        <CloudSlashIcon size={20} weight="fill" color={colors.wrong} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="callout" weight="600" numberOfLines={1}>
          {t('ds.loadMoreFailed')}
        </Text>
        <Text variant="caption" color="muted" numberOfLines={1}>
          {t('ds.loadMoreFailedText')}
        </Text>
      </View>
      <Button variant="filled" tone="neutral" size="S" onPress={onRetry}>
        {t('callback.retry')}
      </Button>
    </View>
  )
}

function End({ label }: { label: string }) {
  const { colors } = useTheme()
  const clear = alpha(colors.border, 0)
  return (
    <View accessible style={{ minHeight: END_ROW_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: tokens.space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[4], width: '100%', maxWidth: 240 }}>
        <LinearGradient colors={[clear, colors.border]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, height: 1 }} />
        <LightningIcon size={16} weight="fill" color={colors.accent} />
        <LinearGradient colors={[colors.border, clear]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, height: 1 }} />
      </View>
      <Text variant="caption" color="muted" align="center">
        {label}
      </Text>
    </View>
  )
}
