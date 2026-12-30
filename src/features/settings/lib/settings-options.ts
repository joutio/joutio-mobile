import { formatDate } from '@joutio/client/core/i18n'
import { currentLanguage, t } from '@/lib/i18n'

export const LANGUAGES = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
] as const

export const APPEARANCE = () =>
  [
    { value: 'dark', label: t('settings.dark') },
    { value: 'light', label: t('settings.light') },
    { value: 'system', label: t('settings.system') },
  ] as const

/** « 12 mai 1994 » */
export const shortDate = (iso: string) => formatDate(new Date(iso), currentLanguage(), { day: 'numeric', month: 'short', year: 'numeric' })
