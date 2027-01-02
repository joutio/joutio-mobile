import * as Notifications from 'expo-notifications'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { onBeforeSessionClear } from '@/lib/auth'
import { devicePushTokenChanged, syncExpoPush, unregisterExpoPush } from '../lib/expo-push'

/** L'appareil du joueur, inscrit aux push tant que sa session est ouverte, et retiré juste avant qu'elle ne se ferme. Pas pour un invité. */
export function PushRegistration() {
  useEffect(() => onBeforeSessionClear((reason) => unregisterExpoPush(reason === undefined)), [])
  useEffect(() => {
    const sync = () => {
      void syncExpoPush().catch(() => undefined)
    }
    sync()
    const state = AppState.addEventListener('change', (next) => {
      if (next === 'active') sync()
    })
    // Seul un jeton réellement renouvelé relance l'inscription (le listener reçoit aussi nos propres lectures).
    const token = Notifications.addPushTokenListener((next) => {
      if (devicePushTokenChanged(next)) sync()
    })
    return () => {
      state.remove()
      token.remove()
    }
  }, [])
  return null
}
