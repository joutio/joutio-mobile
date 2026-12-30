import { pseudonymIssue, usePseudonymAvailability, type PseudonymIssue } from '@joutio/client/player'
import { useEffect, useState } from 'react'
import { t } from '@/lib/i18n'
import { toastError } from '@/lib/errors'

/** Refus d'un champ du profil (pseudonyme pris ou invalide, ou autre raison du serveur). Passé à `mutate(v, { onError })`. */
export const profileSaveError = (error: unknown) => toastError(error, t('settings.saveError'))

/** Règle du pseudonyme, dans la langue courante (lue à l'appel). */
export const pseudonymRules = () => t('settings.pseudonymRules')

/** État de saisie du pseudonyme : règles locales immédiates, unicité vérifiée par le serveur après une courte pause. */
export type PseudonymCheck = { state: 'unchanged' | 'checking' | 'available' | 'taken' } | { state: 'invalid'; issue: PseudonymIssue }

const PSEUDONYM_CHECK_DELAY_MS = 350

export function usePseudonymCheck(value: string, current: string | undefined): PseudonymCheck {
  const trimmed = value.trim()
  const unchanged = trimmed === (current ?? '')
  const issue = unchanged ? null : pseudonymIssue(trimmed)
  const [debounced, setDebounced] = useState(trimmed)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(trimmed), PSEUDONYM_CHECK_DELAY_MS)
    return () => clearTimeout(timer)
  }, [trimmed])
  const settled = debounced === trimmed
  // Pseudonyme invalide ou vide : la lib ne lit rien. La temporisation reste dans l'app.
  const query = usePseudonymAvailability(!unchanged && issue === null && settled ? debounced : '')
  if (unchanged) return { state: 'unchanged' }
  if (issue) return { state: 'invalid', issue }
  if (!settled || query.isPending || query.isFetching) return { state: 'checking' }
  if (query.data && !query.data.valid) return { state: 'invalid', issue: 'characters' }
  // Vérification indisponible : le serveur tranche à l'enregistrement.
  return query.data?.available === false ? { state: 'taken' } : { state: 'available' }
}
