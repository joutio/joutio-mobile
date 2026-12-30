import { I18nManager, StyleSheet } from 'react-native'
import Animated, { interpolateColor, useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { CaretLeftIcon, CaretRightIcon } from '../icons'
import { useBarProgress } from '../lib/bar-progress'
import { useTheme } from '../theme/theme-provider'
import { ButtonBadge, IconButton, type IconButtonProps } from './icon-button'
import { PressableScale } from './pressable-scale'
import { useT } from '@/lib/i18n'

/** Ni style, ni taille : la barre décide seule du rendu de ses boutons. */
export type BarButtonProps = Pick<IconButtonProps, 'icon' | 'label' | 'tone' | 'badge' | 'reports' | 'loading' | 'disabled' | 'onPress'>

/** Sur une image, le fond part de son voile et devient `raised` avec le repli. */
function HeroBarButton({ progress, icon: IconComponent, label, badge, reports = 0, disabled, onPress }: BarButtonProps & { progress: SharedValue<number> }) {
  const t = useT()
  const { colors, radius } = useTheme()
  const { mediaScrim, raised } = colors
  const background = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(progress.value, [0, 1], [mediaScrim, raised]) }))
  const onImage = useAnimatedStyle(() => ({ opacity: 1 - progress.value }))
  const onBar = useAnimatedStyle(() => ({ opacity: progress.value }))
  const waiting = reports > 0 ? t('ds.toHandle', { count: reports }) : typeof badge === 'number' && badge > 0 ? badge : undefined
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={waiting === undefined ? label : `${label}, ${waiting}`}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      pressedScale={0.94}
      onPress={onPress}
    >
      <Animated.View
        style={[
          { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
          disabled ? { backgroundColor: raised } : background,
        ]}
      >
        {disabled ? (
          <IconComponent size={22} color={colors.muted} />
        ) : (
          <>
            <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, onImage]}>
              <IconComponent size={22} color={colors.onMedia} />
            </Animated.View>
            <Animated.View style={onBar}>
              <IconComponent size={22} color={colors.text} />
            </Animated.View>
          </>
        )}
        <ButtonBadge badge={badge} reports={reports} />
      </Animated.View>
    </PressableScale>
  )
}

/**
 * Bouton d'une barre du haut (`navigation.md` § Boutons de la barre) : rond `raised` de 44 pt, le même sur tous les écrans. Seul
 * bouton admis dans `actions` et `header` (`npm run typecheck` le vérifie).
 */
export function BarButton(props: BarButtonProps) {
  const progress = useBarProgress()
  return progress ? <HeroBarButton {...props} progress={progress} /> : <IconButton {...props} variant="gray" />
}

/** Retour de la barre : le chevron suit le sens de lecture. */
export function BarBackButton(props: Pick<BarButtonProps, 'label' | 'onPress'>) {
  return <BarButton {...props} icon={I18nManager.isRTL ? CaretRightIcon : CaretLeftIcon} />
}
