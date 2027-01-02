import { pathOf, request } from '@joutio/client/core'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { create } from 'zustand'
import { api } from '@/lib/api'
import { getAccessToken, getUserId } from '@/lib/auth'
import { config } from '@/lib/config'
import { t } from '@/lib/i18n'
import { getItem, setItem } from '@/lib/storage'

/** L'appareil du joueur, par son installation (`docs/api/compte.md`) : inscrit par `PUT`, retiré par `DELETE`. */
const PUSH_DEVICE = '/api/me/push-devices/{installationId}'
const INSTALLATION_KEY = 'joutio.push.installation'
const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined
export const pushConfigured = Boolean(projectId) && Platform.OS !== 'web'

type Permission = 'unknown' | 'granted' | 'denied' | 'undetermined' | 'unavailable'
export const usePushState = create<{ permission: Permission; error: boolean }>(() => ({ permission: 'unknown', error: false }))
let installationPromise: Promise<string> | undefined
let operations: Promise<unknown> = Promise.resolve()
let generation = 0
/** Dernière inscription acceptée par le serveur : un même jeton n'est renvoyé qu'après ce délai. */
const REGISTRATION_REFRESH_MS = 12 * 60 * 60 * 1000
let registered: { key: string; at: number } | undefined
let lastDeviceToken: string | undefined

/**
 * Vrai si le jeton de l'appareil a changé. `getExpoPushTokenAsync` ré-émet le jeton courant vers
 * `addPushTokenListener` : sans ce filtre, le listener relance une inscription qui le ré-émet, en boucle.
 */
export function devicePushTokenChanged(token: { data: unknown }): boolean {
  const value = JSON.stringify(token.data)
  if (value === lastDeviceToken) return false
  lastDeviceToken = value
  return true
}

function installationId(): Promise<string> {
  installationPromise ??= (async () => {
    const existing = await getItem(INSTALLATION_KEY)
    if (existing) return existing
    // UUID de cette session native, persisté pour identifier durablement l’installation.
    const id = Constants.sessionId
    await setItem(INSTALLATION_KEY, id)
    return id
  })()
  return installationPromise
}

export async function refreshPushPermission() {
  if (Platform.OS === 'web') {
    usePushState.setState({ permission: 'unavailable' })
    return false
  }
  const permission = await Notifications.getPermissionsAsync()
  const granted = permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  usePushState.setState({ permission: granted ? 'granted' : permission.status })
  return granted
}

/**
 * Les canaux Android que le serveur nomme ([push](docs/api/compte.md)) : ceux qui cherchent sonnent une fois, puis leur notification se
 * met à jour en silence. Recréer un canal ne change que son nom.
 */
export async function createPushChannels() {
  if (Platform.OS !== 'android') return
  const { HIGH, LOW } = Notifications.AndroidImportance
  await Promise.all([
    Notifications.setNotificationChannelAsync('challenges', { name: t('mobile.notifications.channel.challenges'), importance: HIGH }),
    Notifications.setNotificationChannelAsync('seekers', { name: t('mobile.notifications.channel.seekers'), importance: HIGH }),
    Notifications.setNotificationChannelAsync('seekers-silent', { name: t('mobile.notifications.channel.seekersSilent'), importance: LOW }),
  ])
}

export async function requestPushPermission() {
  // Android 13 ne montre la demande que si un canal existe.
  await createPushChannels()
  await Notifications.requestPermissionsAsync()
  await refreshPushPermission()
  await syncExpoPush()
}

/** File d'opérations : aucune inscription retardée ne survit à une déconnexion. */
export function syncExpoPush(): Promise<void> {
  const userId = getUserId()
  const started = generation
  const task = operations
    .catch(() => undefined)
    .then(async () => {
      if (!pushConfigured || !userId || userId !== getUserId() || started !== generation) return
      const granted = await refreshPushPermission()
      const installation = await installationId()
      if (!granted) {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 8000)
        try {
          await request(api, 'delete', PUSH_DEVICE, { path: { installationId: installation }, signal: controller.signal })
          registered = undefined
        } finally {
          clearTimeout(timeout)
        }
        return
      }
      const token = await new Promise<string>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Push registration timeout')), 8000)
        Notifications.getExpoPushTokenAsync({ projectId })
          .then(({ data }) => resolve(data), reject)
          .finally(() => clearTimeout(timeout))
      })
      if (userId !== getUserId() || started !== generation) return
      const key = `${userId}|${installation}|${token}`
      if (registered?.key === key && Date.now() - registered.at < REGISTRATION_REFRESH_MS) {
        usePushState.setState({ error: false })
        return
      }
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 8000)
      try {
        await request(api, 'put', PUSH_DEVICE, {
          path: { installationId: installation },
          body: { token, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID' },
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timeout)
      }
      registered = { key, at: Date.now() }
      usePushState.setState({ error: false })
    })
  operations = task
  return task.catch((error: unknown) => {
    usePushState.setState({ error: true })
    throw error
  })
}

/** Appel direct borné, sans refresh ni récursion si la session est déjà refusée. */
export async function unregisterExpoPush(waitForWrites = true): Promise<void> {
  generation++
  registered = undefined
  const accessToken = getAccessToken()
  if (!pushConfigured || !accessToken) return
  const installation = await installationId()
  const controller = new AbortController()
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    // Attend l'écriture précédente, déjà bornée par le client API, avant la suppression.
    if (waitForWrites) {
      let waiting: ReturnType<typeof setTimeout> | undefined
      try {
        await Promise.race([
          operations.catch(() => undefined),
          new Promise<void>((resolve) => {
            waiting = setTimeout(resolve, 9000)
          }),
        ])
      } finally {
        clearTimeout(waiting)
      }
    }
    timeout = setTimeout(() => controller.abort(), 3000)
    await fetch(`${config.apiUrl}${pathOf(PUSH_DEVICE, { installationId: installation })}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    })
  } catch {
    // Hors ligne : le serveur ne peut pas révoquer l'installation ; la prochaine connexion la réaffecte.
  } finally {
    clearTimeout(timeout)
  }
}
