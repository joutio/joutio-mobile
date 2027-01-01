import { LargeTitleContext, useLargeTitleScroll } from './morphing-header'
import type { SharedValue } from 'react-native-reanimated'
import { haptic } from '../haptics'
import { LoadMoreContext } from '../lib/load-more-zone'
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { ScrollView, View, type ScrollViewInstance, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native'
import { createTabList } from 'react-native-collapsible-tabs-native'
import { withActivePageScrollsToTop } from '../lib/tab-page'
import { assignRef } from '../lib/assign-ref'
import { ScrollEndContext } from '../lib/tab-bar-inset'

export interface LoadMoreOptions {
  /** Une page suivante existe (et la précédente n'a pas échoué). */
  enabled: boolean
  loading?: boolean
  resetKey?: unknown
  onLoadMore: () => unknown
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

/** Native gesture and indicator (`LoadMoreZone`, `lib/load-more-zone`); React only coordinates the request. Appending never scrolls the list. */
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
  const release = useCallback(
    (felt: boolean) => {
      if (locked.current || latest.current.loading) return
      locked.current = true
      if (!felt) haptic('light')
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
    },
    [finish],
  )
  const load = useCallback(() => release(false), [release])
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
  const value = useMemo(() => ({ enabled: enabled && !loading, busy, load, release }), [enabled, loading, busy, load, release])
  return <LoadMoreContext.Provider value={value}>{overlay ? children : <View style={[{ flex: 1 }, style]}>{children}</View>}</LoadMoreContext.Provider>
}

/** The same native scroll node is shared with FlashList, tabs and TrueSheet. */
export function LoadMoreScrollView(props: ScrollViewProps & { ref?: Ref<ScrollViewInstance | null> }) {
  const title = useContext(LargeTitleContext)
  return title ? <TitleLoadMoreScrollView scrollY={title.scrollY} {...props} /> : <PlainLoadMoreScrollView {...props} />
}

/** Sous un grand titre, la liste publie son défilement natif au `MorphingHeader`. */
function TitleLoadMoreScrollView({ scrollY, ref, ...props }: ScrollViewProps & { ref?: Ref<ScrollViewInstance | null>; scrollY: SharedValue<number> }) {
  const titleScroll = useLargeTitleScroll(scrollY)
  const attach = useCallback(
    (node: ScrollViewInstance | null) => {
      if (node) titleScroll.ref(node as never)
      assignRef(ref, node)
    },
    [ref, titleScroll],
  )
  return <PlainLoadMoreScrollView {...props} ref={attach} />
}

function PlainLoadMoreScrollView({ ref, children, ...props }: ScrollViewProps & { ref?: Ref<ScrollViewInstance | null> }) {
  const scrollEnd = useContext(ScrollEndContext)
  return (
    <ScrollView {...props} ref={ref} scrollEventThrottle={props.scrollEventThrottle ?? 16}>
      {children}
      {/* Une vue, pas une marge : FlashList mesure et place son contenu sans compter celle du défilement. */}
      {scrollEnd > 0 && <View style={{ height: scrollEnd }} />}
    </ScrollView>
  )
}
export const TabLoadMoreScrollView = withActivePageScrollsToTop(createTabList(LoadMoreScrollView))
