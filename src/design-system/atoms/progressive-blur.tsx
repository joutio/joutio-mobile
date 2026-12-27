import { ProgressiveBlurView } from 'expo-backdrop'
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedProps, type AnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { BLUR_FADE } from '../lib/scroll-edge'
import { alpha } from '../theme/color'
import { useTheme } from '../theme/theme-provider'

const AnimatedBlur = Animated.createAnimatedComponent(ProgressiveBlurView)

export interface ProgressiveBlurProps {
  height: number
  /** De 0 à 1 : contenu passé dessous (`edgeCoverage`). Invisible à 0. */
  coverage: SharedValue<number>
  /** Longueur du fondu en bas ; au-dessus, le voile est plein. */
  fade?: number
  /** Place et déplacement (translations seules). */
  style?: StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>
}

/**
 * Flou progressif sous une barre du haut, sans filet : `ProgressiveBlurView` d'`expo-backdrop` en bord « soft », avec un
 * voile du fond à 85 %. Posé après le contenu et avant la barre. `coverage` est fourni par l'écran (patch de la
 * bibliothèque) : elle ne devine pas quelle liste défile sous des onglets ou sur une image. Les couleurs suivent le
 * thème de l'app et non celui du système. Ne capte aucun toucher.
 */
export function ProgressiveBlur({ height, coverage, fade = BLUR_FADE, style }: ProgressiveBlurProps) {
  const { colors, scheme } = useTheme()
  const animatedProps = useAnimatedProps(() => ({ coverage: coverage.value }))
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height }, style]}>
      <AnimatedBlur
        edge="top"
        edgeStyle="soft"
        startOffset={height > 0 ? Math.max(0, 1 - fade / height) : 0}
        tint={scheme === 'dark' ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'}
        tintColor={alpha(colors.bg, 0.85)}
        fallbackColor={colors.bg}
        animatedProps={animatedProps}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  )
}
