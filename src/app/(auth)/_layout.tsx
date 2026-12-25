import { Stack } from 'expo-router'
import { useTheme } from '@/design-system'

/** Entrée du groupe quand la navigation y bascule (`Stack.Protected`). */
export const unstable_settings = { anchor: 'login' }

export default function AuthLayout() {
  const { colors } = useTheme()
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="code" />
    </Stack>
  )
}
