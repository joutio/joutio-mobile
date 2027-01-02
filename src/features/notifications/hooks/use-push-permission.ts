import { useEffect, useState } from 'react'
import { AppState, Linking } from 'react-native'
import { toast } from '@/design-system'
import { useT } from '@/lib/i18n'
import { refreshPushPermission, requestPushPermission, usePushState } from '../lib/expo-push'

/**
 * L'autorisation des notifications du téléphone, relue au retour dans l'app : elle se change aussi dans ses réglages. `activate` ouvre la
 * demande, ou ces réglages quand le système ne la montre plus, et rend vrai si elle est accordée.
 */
export function usePushPermission() {
  const t = useT()
  const permission = usePushState((state) => state.permission)
  const failed = usePushState((state) => state.error)
  useEffect(() => {
    const refresh = () => {
      void refreshPushPermission().catch(() => undefined)
    }
    refresh()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh()
    })
    return () => subscription.remove()
  }, [])
  // Permission du système (aucune donnée serveur) : un simple état d'attente.
  const [pending, setPending] = useState(false)
  const activate = async () => {
    setPending(true)
    try {
      await (permission === 'denied' || (permission === 'granted' && !failed) ? Linking.openSettings() : requestPushPermission())
    } catch {
      toast.warning(t('mobile.notifications.push.failed'))
    } finally {
      setPending(false)
    }
    return usePushState.getState().permission === 'granted'
  }
  return { permission, failed, allowed: permission === 'granted', blocked: permission === 'denied' || permission === 'undetermined', pending, activate }
}
