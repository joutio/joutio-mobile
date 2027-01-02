import { Stack } from 'expo-router'
import { useEffect } from 'react'
import { useTheme } from '@/design-system'
import { SessionEndedScreen, SignInActions, useSessionStore } from '@/features/auth'

/**
 * La page du compte d'un invité, par-dessus l'écran d'où il vient : connexion, code, puis ce qu'identity demande encore. Le layout `(app)` ne
 * la garde que tant qu'il joue sans compte : inscrit, il retrouve son écran.
 */
export default function AccountLayout() {
  const { colors } = useTheme()
  const pending = useSessionStore((state) => state.pendingSignIn)
  const setPending = useSessionStore((state) => state.setPendingSignIn)
  const endReason = useSessionStore((state) => state.endReason)
  const suspension = useSessionStore((state) => state.suspension)
  const acknowledgeEnd = useSessionStore((state) => state.acknowledgeEnd)
  // Partie sans finir : la connexion recommencera.
  useEffect(() => () => setPending(null), [setPending])

  if (endReason) return <SessionEndedScreen reason={endReason} suspension={suspension} onLogin={acknowledgeEnd} />
  if (pending) return <SignInActions pending={pending} />
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
}
