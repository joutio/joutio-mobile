import { requireNativeViewManager } from 'expo-modules-core'
import { createContext, useContext, useRef, type ReactNode } from 'react'
import { View, type ViewProps } from 'react-native'
import { useReducedMotion } from '../motion'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { PULL_HAPTIC_MARKS } from './pull-haptic-step'
import { usePullMarks } from './pull-haptics'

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
  marks: number[]
  onLoad: () => void
  onPullMark: (event: { nativeEvent: { progress: number } }) => void
}
const NativeLoadMore = requireNativeViewManager<NativeProps>('JoutioLoadMore')
export interface LoadContext {
  enabled: boolean
  /** Une suite demandée d'ici est en cours. */
  busy: boolean
  load: () => void
  /** Suite demandée au geste ; `felt` : son armement a déjà vibré sous le doigt. */
  release: (felt: boolean) => void
}
export const LoadMoreContext = createContext<LoadContext | null>(null)
export const useInsideLoadMore = () => useContext(LoadMoreContext) !== null
export const useLoadMoreAction = () => useContext(LoadMoreContext)?.load ?? null
export const useLoadMoreBusy = () => useContext(LoadMoreContext)?.busy ?? false

/**
 * Annonce de la suite, sous `DragToLoadMore` : le geste, le suivi du doigt, la pastille et l'effacement de l'annonce
 * sont natifs (`modules/joutio-refresh`).
 */
export function LoadMoreZone({ children }: { children: ReactNode }) {
  const context = useContext(LoadMoreContext)
  const { colors } = useTheme()
  const reducedMotion = useReducedMotion()
  const felt = useRef(false)
  const onPullMark = usePullMarks(felt)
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
      marks={PULL_HAPTIC_MARKS}
      onPullMark={onPullMark}
      onLoad={() => {
        context.release(felt.current)
        felt.current = false
      }}
    >
      <View collapsable={false}>{children}</View>
    </NativeLoadMore>
  )
}
