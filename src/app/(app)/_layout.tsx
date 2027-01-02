import { ActiveGameBanner, BannerGameWatch } from '@/features/play/components/active-game-banner'
import { SearchTransitionHost } from '@/features/play/components/search-transition'
import { IncomingRematch } from '@/features/play/components/incoming-rematch'
import { useSessionScreen } from '@joutio/client/account'
import { Stack } from 'expo-router'
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { TopBannerProvider, useTheme } from '@/design-system'
import { useIsGuest, useSessionStore } from '@/features/auth'
import { VersusTransitionHost } from '@/features/duel/components/versus-transition'
import { AcceptedChallengeRuntime } from '@/features/challenges/accepted-challenge'
import { PushRegistration } from '@/features/notifications/components/push-registration'
import { NotificationsRuntime } from '@/features/notifications/components/notifications-runtime'
import { ArrivalsRuntime } from '@/features/social/components/arrivals-runtime'
import { PremiumHost } from '@/features/premium/premium-host'
import { touched } from '@/lib/touches'
import { ConnectionBanner } from '@/shared/components/connection-banner'
import { useConnectionBanner } from '@/shared/hooks/use-connection-banner'

export const unstable_settings = { anchor: '(tabs)' }

/** Écrans du joueur connecté : les 5 onglets, puis les écrans poussés par-dessus. */
export default function AppLayout() {
  const theme = useTheme()
  const staff = useSessionScreen().data?.staff ?? false
  const guest = useIsGuest()
  const signingIn = useSessionStore((state) => state.pendingSignIn !== null)
  const connection = useConnectionBanner()
  const [bannerGame, setBannerGame] = useState(false)
  // La coupure réseau se signale partout, parcours de jeu compris (plus de `ReconnectCountdown`, 2026-11-14). Une seule
  // bande à la fois : la connexion l'emporte sur la partie en cours.
  const kind = connection.state !== 'hidden' ? 'connection' : bannerGame ? 'game' : null
  // Dernier état de connexion affiché : la bande le garde pendant sa sortie.
  const lastConnection = useRef(connection.state)
  if (connection.state !== 'hidden') lastConnection.current = connection.state
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }} onTouchStart={touched}>
      {/* La bande est choisie ici et portée par chaque écran, en tête de sa mise en page (`TopBannerFrame`). */}
      <TopBannerProvider
        kind={kind}
        render={(shown, safeTop) =>
          shown === 'connection' ? (
            <ConnectionBanner state={lastConnection.current} onRetry={() => void connection.retry()} safeTop={safeTop} />
          ) : (
            <ActiveGameBanner safeTop={safeTop} />
          )
        }
      >
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          {/* Tâches ciblées (`navigation.md`) : atelier d'un sujet et suppression de compte, sans barre d'onglets. */}
          <Stack.Screen name="workshop" />
          <Stack.Screen name="delete-account" />
          {/* Modération : staff seul, une tâche ciblée elle aussi. */}
          <Stack.Protected guard={staff}>
            <Stack.Screen name="moderation" />
          </Stack.Protected>
          {/* Page du compte d'un invité ; inscrit, il retrouve l'écran d'où il venait. */}
          <Stack.Protected guard={guest || signingIn}>
            <Stack.Screen name="account" />
          </Stack.Protected>
          {/* Jouer : les cartes se glissent à droite. iOS 26 revient en glissant n'importe où : ici, du bord seulement. */}
          <Stack.Screen name="quick-match/index" options={{ animation: 'slide_from_right', fullScreenGestureEnabled: false }} />
          {/* Salon : page classique avec retour. Matchmaking et duel gardent leur présentation immersive. */}
          <Stack.Screen name="room/[roomId]/index" options={{ presentation: 'card' }} />
          {/* Chat de partie : écran poussé, le retour retrouve le salon ou le résultat. */}
          <Stack.Screen name="room/[roomId]/chat" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="matchmaking/[matchmakingId]" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="matchmaking/aborted" options={{ animation: 'fade' }} />
          <Stack.Screen name="duel/[gameId]" options={{ animation: 'fade', gestureEnabled: false }} />
          {/* Résultat d'une partie passée, ouvert depuis l'historique : le retour ramène à la liste. */}
          <Stack.Screen name="result/[gameId]/index" options={{ animation: 'fade' }} />
          {/* Récompenses : écran poussé, le retour retrouve le résultat. */}
          <Stack.Screen name="result/[gameId]/rewards" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="result/[gameId]/chat" options={{ animation: 'slide_from_right' }} />
          {/* Écrans de formulaire (`FormScreen`), sans barre d'onglets : profil et avatar, éditeur de question. */}
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="question-editor" />
        </Stack>
      </TopBannerProvider>
      {/* Transition « Défier le monde », au-dessus de la fiche puis de la recherche. */}
      <SearchTransitionHost />
      <VersusTransitionHost />
      <BannerGameWatch onChange={setBannerGame} />
      {/* Un invité n'a ni notifications, ni abonnements. */}
      {!guest && (
        <>
          <PushRegistration />
          {/* Toasts des notifications reçues ; la pastille suit l'écran de la coque. */}
          <NotificationsRuntime />
          {/* Toast d'un joueur suivi qui arrive en ligne. */}
          <ArrivalsRuntime />
        </>
      )}
      {/* Revanche reçue, au-dessus de tout écran (sauf pendant un duel). */}
      <IncomingRematch />
      {/* Défi accepté (Défis ou revanche) : son salon s'ouvre dès qu'il est prêt. */}
      <AcceptedChallengeRuntime />
      {/* Feuille Premium, ouverte depuis Réglages, Maîtrise ou l'éditeur d'avatar. */}
      <PremiumHost />
    </View>
  )
}
