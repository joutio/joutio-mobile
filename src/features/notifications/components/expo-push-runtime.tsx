import { createNotificationDeduplicator } from '@joutio/client/account'
import * as Notifications from 'expo-notifications'
import { useRootNavigationState, useSegments } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useEffect, useRef, useState } from 'react'
import { useSessionStore } from '@/features/auth/session-store'
import { getUserId, onBeforeSessionClear } from '@/lib/auth'
import { useOpenNotification } from '../hooks/use-open-notification'
import { createPushChannels } from '../lib/expo-push'
import { parsePushNotice, type PushNotice } from '../lib/push-target'

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
})

/** Les push touchés, avant même qu'une session ne soit ouverte. L'inscription de l'appareil suit le joueur : `PushRegistration`. */
export function ExpoPushRuntime() {
  const ready = useSessionStore((state) => state.ready)
  const authenticated = useSessionStore((state) => state.authenticated)
  const [pending, setPending] = useState<PushNotice | null>(null)
  const receiveOnce = useRef(createNotificationDeduplicator())
  const responseEpoch = useRef(0)

  useEffect(
    () =>
      onBeforeSessionClear(async () => {
        responseEpoch.current++
        setPending(null)
        await Notifications.clearLastNotificationResponseAsync().catch(() => undefined)
      }),
    [],
  )

  useEffect(() => {
    let active = true
    let liveResponse = false
    const epoch = responseEpoch.current
    const receive = (response: Notifications.NotificationResponse) => {
      if (!active || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return
      const notice = parsePushNotice(response.notification.request.content.data)
      if (notice && receiveOnce.current(notice.notificationId)) setPending(notice)
    }
    // Écouter d'abord : la lecture du dernier clic ne doit pas écraser un nouveau clic.
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      liveResponse = true
      receive(response)
    })
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response && !liveResponse && responseEpoch.current === epoch) receive(response)
      })
      .catch(() => undefined)
    return () => {
      active = false
      subscription.remove()
    }
  }, [])

  // Au lancement : Android ne montre rien sur un canal qui n'existe pas.
  useEffect(() => {
    void createPushChannels().catch(() => undefined)
  }, [])

  if (!pending || !ready || !authenticated) return null
  return <PendingPush pending={pending} onOpened={() => setPending(null)} />
}

/**
 * Ouvre le push touché, une fois la redirection initiale terminée et le parcours joueur monté. Le flux STOMP, rouvert
 * au retour au premier plan, rouvre les ressources vivantes (défis, pastille) ; la boîte se relit à l'ouverture.
 */
function PendingPush({ pending, onOpened }: { pending: PushNotice; onOpened: () => void }) {
  const navigation = useRootNavigationState()
  const segments = useSegments() as string[]
  const inApp = segments[0] === '(app)'
  const outsidePlayerFlow = segments[0] === 'join'
  const open = useOpenNotification()

  useEffect(() => {
    if (!navigation?.key) return
    if (pending.userId === getUserId() && outsidePlayerFlow) {
      router.replace('/home')
      return
    }
    if (!inApp) return
    onOpened()
    void Notifications.clearLastNotificationResponseAsync().catch(() => undefined)
    if (pending.userId !== getUserId()) return
    void open(pending, pending.userId)
  }, [pending, navigation?.key, inApp, outsidePlayerFlow, open, onOpened])
  return null
}
