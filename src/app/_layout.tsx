import { onlineManager } from '@tanstack/react-query'
import { useSessionScreen } from '@joutio/client/account'
import { createJoutioQueryClient, JoutioClientProvider, useRealtime } from '@joutio/client/core'
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Notice, Button, DialogHost, ThemeProvider, ToastHost, tokens, useJoutioFonts, useTheme } from '@/design-system'
import { LaunchScreen, SessionRuntime, SignInActions, useLogout, useSessionStore } from '@/features/auth'
import { useLanguageSync } from '@/features/me'
import { ExpoPushRuntime } from '@/features/notifications/components/expo-push-runtime'
import { useCatalogAccess } from '@/features/auth/hooks/use-catalog-access'
import { api } from '@/lib/api'
import { useAppVisible, useScreenVisible } from '@/lib/visibility'
import { realtime } from '@/lib/realtime'
import { useNetworkStore, useNetworkWatch } from '@/shared/hooks/use-online'
import { useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

SplashScreen.preventAutoHideAsync().catch(() => undefined)
// Le splash natif s'efface sur `LaunchScreen` (même logo, même fond) au lieu de couper net.
SplashScreen.setOptions({ fade: true, duration: 250 })

/**
 * Durée minimale du lancement (`onboarding.md`, étape Lancement) : un splash qui disparaît en une frame
 * passe pour un bug. Comptée depuis le chargement du module, splash natif et `LaunchScreen` compris.
 */
const LAUNCH_MIN_MS = 1200
const launchStartedAt = Date.now()

/** Vrai une fois `LAUNCH_MIN_MS` écoulées depuis le démarrage de l'app. */
function useLaunchMinElapsed(): boolean {
  const [elapsed, setElapsed] = useState(() => Date.now() - launchStartedAt >= LAUNCH_MIN_MS)
  useEffect(() => {
    if (elapsed) return
    const timer = setTimeout(() => setElapsed(true), Math.max(0, LAUNCH_MIN_MS - (Date.now() - launchStartedAt)))
    return () => clearTimeout(timer)
  }, [elapsed])
  return elapsed
}

/** L'écran d'entrée (`GET /api/screens/session`) a échoué au démarrage : réessayer, ou se déconnecter. */
function BootError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useT()
  const { colors } = useTheme()
  const logout = useLogout()
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: tokens.space[4], padding: tokens.space[5], backgroundColor: colors.bg }}>
      <Notice title={t('boot.title')} message={errorText(error)} />
      <Button full onPress={onRetry}>
        {t('callback.retry')}
      </Button>
      <Button full variant="plain" tone="neutral" loading={logout.isPending} onPress={() => logout.mutate()}>
        {t('onboarding.ended.logout')}
      </Button>
    </View>
  )
}

function Navigation() {
  const ready = useSessionStore((state) => state.ready)
  const authenticated = useSessionStore((state) => state.authenticated)
  const pendingSignIn = useSessionStore((state) => state.pendingSignIn)
  const launchMinElapsed = useLaunchMinElapsed()

  if (!launchMinElapsed || !ready) return <LaunchScreen />
  if (authenticated) return <SignedInNavigation />
  // Connexion en attente : date de naissance et CGU, demandées par identity avant tout jeton (`onboarding.md`).
  if (pendingSignIn) return <SignInActions pending={pendingSignIn} />
  return <Routes authenticated={false} />
}

/** Session ouverte : le fil du joueur fait relire les écrans qu'il concerne ; l'écran d'entrée donne la langue. */
function SignedInNavigation() {
  useRealtime()
  const session = useSessionScreen()
  useLanguageSync(session.data?.language)
  const catalogAccess = useCatalogAccess()

  if (!session.data) return session.isError ? <BootError error={session.error} onRetry={() => void session.refetch()} /> : <LaunchScreen />
  return <Routes authenticated catalogAccess={catalogAccess} />
}

function Routes({ authenticated, catalogAccess = false }: { authenticated: boolean; catalogAccess?: boolean }) {
  const { colors } = useTheme()
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={authenticated}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!authenticated}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Lien de salon partagé : ouvert avec ou sans session. */}
      <Stack.Screen name="join/[roomId]" />
      {/* Liens universels go.joutio.com (partage.md § 2), avec ou sans session. */}
      <Stack.Screen name="p/[id]" />
      <Stack.Screen name="t/[id]" />
      <Stack.Screen name="j/[id]" />
      <Stack.Protected guard={authenticated && catalogAccess}>
        <Stack.Screen name="(dev)" />
      </Stack.Protected>
    </Stack>
  )
}

// Hors connexion, les lectures attendent le réseau au lieu d'échouer, puis partent à son retour.
onlineManager.setEventListener((setOnline) => useNetworkStore.subscribe((state) => setOnline(state.online)))

/**
 * Racine de `@joutio/client` : client HTTP, transport STOMP, horloge, visibilité de l'app et des écrans, et un cache
 * **par session** — un autre compte ne voit jamais les données du précédent, sans que l'app touche au cache.
 */
function JoutioRoot({ children }: { children: ReactNode }) {
  const userId = useSessionStore((state) => state.userId)
  const [cache, setCache] = useState(() => ({ userId, client: createJoutioQueryClient() }))
  if (cache.userId !== userId) setCache({ userId, client: createJoutioQueryClient() })
  return (
    <JoutioClientProvider
      http={api}
      realtime={realtime}
      clock={Date.now}
      useScreenVisible={useScreenVisible}
      useAppVisible={useAppVisible}
      queryClient={cache.client}
    >
      {children}
    </JoutioClientProvider>
  )
}

function Root() {
  const { colors, scheme } = useTheme()
  useNetworkWatch()

  // Fond natif derrière les transitions : sans lui, la navigation montre un fond clair.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => undefined)
  }, [colors.bg])

  // Thème react-navigation : ses fonds par défaut (scènes d'onglets, cartes) sont clairs et apparaissent pendant
  // les transitions natives. Ils reprennent ici le fond de l'app.
  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme
    return {
      ...base,
      colors: { ...base.colors, background: colors.bg, card: colors.bg, border: colors.border, text: colors.text, primary: colors.accent },
    }
  }, [scheme, colors])

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <SessionRuntime />
      <Navigation />
      <ExpoPushRuntime />
      <ToastHost />
      <DialogHost />
    </NavigationThemeProvider>
  )
}

export default function RootLayout() {
  const fontsReady = useJoutioFonts()

  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync().catch(() => undefined)
  }, [fontsReady])

  if (!fontsReady) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
          <JoutioRoot>
            <ThemeProvider>
              <Root />
            </ThemeProvider>
          </JoutioRoot>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
