import { View } from 'react-native'
import { SplashLogo, useTheme } from '@/design-system'

/** Lancement, au thème de l'utilisateur : au moins 1,2 s (`LAUNCH_MIN_MS`), puis le temps de restaurer la session. */
export function LaunchScreen() {
  const { colors } = useTheme()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <SplashLogo />
    </View>
  )
}
