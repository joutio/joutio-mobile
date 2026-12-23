import { useEffect } from 'react'
import type { Language } from '@joutio/client/core/types'
import { useLanguageStore } from '@/lib/i18n'

/**
 * Aligne la langue de l'app sur celle de l'écran de session (`SessionScreen.language`) : après un changement dans les
 * Réglages, le signal `SETTINGS` relit la session et la langue suit.
 */
export function useLanguageSync(language: Language | undefined) {
  const setLanguage = useLanguageStore((state) => state.setLanguage)
  useEffect(() => {
    if (language) setLanguage(language)
  }, [language, setLanguage])
}
