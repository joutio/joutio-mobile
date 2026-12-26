import { ScrollEdgeContext } from './scroll-edge'
import { haptic } from '../haptics'
import { requireNativeViewManager } from 'expo-modules-core'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { ScrollView, View, type ScrollViewInstance, type ScrollViewProps, type StyleProp, type ViewProps, type ViewStyle } from 'react-native'
import { createTabList } from 'react-native-collapsible-tabs-native'
import { useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { withActivePageScrollsToTop } from './tab-page'

interface NativeProps extends ViewProps {
  enabled: boolean
  loading: boolean
  reducedMotion: boolean
  baseDuration: number
  exitDuration: number
  surfaceColor: string
  borderColor: string
  textColor: string
  accentColor: string
  mutedColor: string
  onLoad: () => void
}
const NativeLoadMore = requireNativeViewManager<NativeProps>('JoutioLoadMore')
interface LoadContext {
  enabled: boolean
  /** Une suite demandée d'ici est en cours. */
  busy: boolean
  load: () => void
}
const Context = createContext<LoadContext | null>(null)
export const useInsideLoadMore = () => useContext(Context) !== null
export const useLoadMoreAction = () => useContext(Context)?.load ?? null
export const useLoadMoreBusy = () => useContext(Context)?.busy ?? false

/**
 * Annonce de la suite, sous `DragToLoadMore` : le geste, le suivi du doigt, la pastille et l'effacement de l'annonce
 * sont natifs (`modules/joutio-refresh`).
 */
export function LoadMoreZone({ children }: { children: ReactNode }) {
  const context = useContext(Context)
  const { colors } = useTheme()
  const reducedMotion = useReducedMotion()
  if (!context) return children
  return (
    <NativeLoadMore
      enabled={context.enabled}
      // Seule la surface qui déclenche possède la pastille : une requête partagée peut aussi mettre à jour l'écran sous
      // la feuille.
      loading={context.busy}
      reducedMotion={reducedMotion}
      baseDuration={tokens.motion.base.duration}
      exitDuration={tokens.motion.exit.duration}
      surfaceColor={colors.surface}
      borderColor={colors.border}
      textColor={colors.text}
      accentColor={colors.accent}
      mutedColor={colors.muted}
      onLoad={context.load}
    >
      <View collapsable={false}>{children}</View>
    </NativeLoadMore>
  )
}
export interface DragToLoadMoreProps {
  enabled: boolean
  loading?: boolean
  resetKey?: unknown
  onLoadMore: () => unknown
  style?: StyleProp<ViewStyle>
  /** Preserve the direct scroll child required by TrueSheet. */
  overlay?: boolean
  children: ReactNode
}

/** Native gesture and indicator (`LoadMoreZone`); React only coordinates the request. Appending never scrolls the list. */
export function DragToLoadMore({ enabled, loading = false, onLoadMore, style, overlay = false, resetKey, children }: DragToLoadMoreProps) {
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const cycle = useRef(0)
  const latest = useRef({ enabled, loading, onLoadMore })
  latest.current = { enabled, loading, onLoadMore }
  const finish = useCallback((id: number) => {
    if (cycle.current !== id) return
    locked.current = false
    setBusy(false)
  }, [])
  const load = useCallback(() => {
    if (locked.current || latest.current.loading) return
    locked.current = true
    haptic('light')
    const id = ++cycle.current
    setBusy(true)
    let result: unknown
    try {
      result = latest.current.onLoadMore()
    } catch {
      finish(id)
      return
    }
    // Await promises, including React Query's result. Legacy void/local callbacks
    // get two commit frames; their controlled loading prop remains authoritative.
    Promise.resolve(result)
      .catch(() => undefined)
      .finally(() => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (result !== undefined || !latest.current.loading) finish(id)
          }),
        )
      })
  }, [finish])
  useEffect(() => {
    if (!loading && locked.current) finish(cycle.current)
  }, [loading, finish])
  useEffect(() => {
    if (!busy) return
    const id = cycle.current
    const timer = setTimeout(() => finish(id), 12_000)
    return () => clearTimeout(timer)
  }, [busy, finish])
  useEffect(() => {
    cycle.current += 1
    locked.current = false
    setBusy(false)
    return () => {
      cycle.current += 1
    }
  }, [resetKey])
  const value = useMemo(() => ({ enabled: enabled && !loading, busy, load }), [enabled, loading, busy, load])
  return <Context.Provider value={value}>{overlay ? children : <View style={[{ flex: 1 }, style]}>{children}</View>}</Context.Provider>
}

/** The same native scroll node is shared with FlashList, tabs and TrueSheet. */
export function LoadMoreScrollView({ ref, ...props }: ScrollViewProps & { ref?: Ref<ScrollViewInstance | null> }) {
  const edge = useContext(ScrollEdgeContext)
  const onScroll: ScrollViewProps['onScroll'] = edge
    ? (event) => {
        edge.value = event.nativeEvent.contentOffset.y + event.nativeEvent.contentInset.top
        props.onScroll?.(event)
      }
    : props.onScroll
  return <ScrollView {...props} ref={ref} scrollEventThrottle={props.scrollEventThrottle ?? 16} onScroll={onScroll} />
}
export const TabLoadMoreScrollView = withActivePageScrollsToTop(createTabList(LoadMoreScrollView))
