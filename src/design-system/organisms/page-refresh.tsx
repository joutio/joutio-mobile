import { Platform } from 'react-native'
import { useEvent, useSharedValue } from 'react-native-reanimated'
import { useGuardedRefresh } from '../lib/guarded-refresh'
import { PULL_THRESHOLD } from '../lib/pull-threshold'
import { usePullHaptics } from '../lib/pull-haptics'

/** Géométrie de l'en-tête repliable, telle que le conteneur natif la publie. */
export interface HeaderGeometry {
  offset: number
  collapsibleHeight: number
  measured: boolean
}

/** Coordonne la requête ; le conteneur d'onglets possède le geste, l'app dessine l'indicateur (`PullIndicator`). */
export function usePageRefresh(onRefresh?: () => Promise<unknown> | void) {
  const { refreshing, refresh, felt } = useGuardedRefresh(onRefresh)
  const pull = useSharedValue(0)
  // iOS : dit par le natif (doigt sur la liste, l'en-tête ou les onglets). Android : la traction ne vient que du doigt.
  const dragging = useSharedValue(Platform.OS === 'android')
  usePullHaptics(pull, dragging, refreshing, felt, PULL_THRESHOLD)
  const header = useSharedValue<HeaderGeometry>({ offset: 0, collapsibleHeight: 0, measured: false })
  const onHeaderOffsetChange = useEvent<{ pull: number; offset: number; collapsibleHeight: number; dragging: boolean }>(
    (event) => {
      'worklet'
      // Avant `pull`, que la vibration observe.
      if (Platform.OS === 'ios') dragging.value = event.dragging
      pull.value = event.pull
      header.value = { offset: event.offset, collapsibleHeight: event.collapsibleHeight, measured: true }
    },
    ['topHeaderOffsetChange', 'onHeaderOffsetChange'],
  )

  if (!onRefresh) return { refreshing: false, pull, header, tabProps: { onHeaderOffsetChange } }

  return {
    refreshing,
    pull,
    header,
    tabProps: {
      // Android déclenche à la course du doigt (la moitié comptée) : un peu plus loin, pour armer avant de partir.
      refreshThreshold: Platform.OS === 'android' ? PULL_THRESHOLD + 4 : PULL_THRESHOLD,
      refreshing,
      onRefresh: refresh,
      // Indicateur système masqué partout : `PullIndicator` se dessine depuis la traction.
      refreshIndicatorHidden: true,
      onHeaderOffsetChange,
    },
  }
}
