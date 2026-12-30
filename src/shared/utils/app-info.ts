import { version } from '@joutio/client/package.json'
import { requireOptionalNativeModule } from 'expo'
import { Platform } from 'react-native'

/**
 * Module natif `expo-application`, lu de façon optionnelle : un dev build antérieur à son ajout (2026-11-13) ne le
 * contient pas, et un import direct ferait planter l'app au lancement.
 */
interface ExpoApplicationModule {
  nativeApplicationVersion?: string | null
  nativeBuildVersion?: string | null
}

const native = requireOptionalNativeModule<ExpoApplicationModule>('ExpoApplication')

/** Version affichée dans Réglages › Aide : `1.8.0 (412)`. */
export const appVersion = native ? `${native.nativeApplicationVersion ?? '—'} (${native.nativeBuildVersion ?? '—'})` : '—'

/** `@joutio/client` embarqué par cette version de l'app. */
export const clientVersion = version

/** Le système et, sur Android, le modèle : `Android 16 · Google Pixel 10`. iOS ne dit que sa version. */
export const deviceName =
  Platform.OS === 'android'
    ? `Android ${Platform.constants.Release} · ${Platform.constants.Manufacturer} ${Platform.constants.Model}`
    : `iOS ${Platform.Version}`
