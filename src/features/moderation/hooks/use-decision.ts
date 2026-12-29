import type { MessageKey } from '@joutio/client/core/i18n'
import { useState } from 'react'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'

/**
 * Une décision du staff, prise sur son écran : un refus se dit dans un toast et rend la main ; un succès quitte l'écran, le
 * bouton reste en attente jusqu'à son départ.
 */
export function useDecision(errorKey: MessageKey) {
  const t = useT()
  const [pending, setPending] = useState(false)
  const decide = <T>(work: () => Promise<T>, done: (result: T) => void) => {
    setPending(true)
    void work().then(done, (error: unknown) => {
      setPending(false)
      toastError(error, t(errorKey))
    })
  }
  return { pending, decide }
}
