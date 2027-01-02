import { useQuickMatch, useStartSeekerAlert, useStopSeekerAlert, useUpdateQuickMatchPreferences, type AlertDuration } from '@joutio/client/home'
import type { TopicItem } from '@joutio/client/topics'
import { useCallback } from 'react'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'

/** Ce que l'éclair et Jouer montrent avant la première lecture. */
const UNKNOWN = { card: null, visible: false, topic: null, alerted: false, alertDuration: 'HALF_HOUR', waiting: 0 } as const

/**
 * Sa présence dans Jouer et « Me prévenir », telles que l'éclair, Jouer et leurs pages les montrent et les changent. Chaque réglage a son
 * action : seul le contrôle touché charge.
 */
export function useMyQuickMatch() {
  const t = useT()
  const served = useQuickMatch()
  const { card, visible, topic, alerted, alertDuration, waiting } = served ?? UNKNOWN
  const { mutate: updateVisible, isPending: changingVisible } = useUpdateQuickMatchPreferences()
  const { mutate: updateTopic, isPending: changingTopic } = useUpdateQuickMatchPreferences()
  const { mutate: start, isPending: starting } = useStartSeekerAlert()
  const { mutate: stop, isPending: stopping } = useStopSeekerAlert()
  const { mutate: extend, isPending: extending, variables: extension } = useStartSeekerAlert()
  const topicId = topic?.topicId ?? null

  const setVisible = useCallback(
    (next: boolean) => updateVisible({ body: { visible: next, topicId } }, { onError: (error) => toastError(error, t('quickMatch.presenceError')) }),
    [t, topicId, updateVisible],
  )
  const setTopic = useCallback(
    (next: TopicItem | null) =>
      updateTopic({ body: { visible, topicId: next?.topicId ?? null } }, { onError: (error) => toastError(error, t('quickMatch.presenceError')) }),
    [t, updateTopic, visible],
  )
  const setAlerted = useCallback(
    (next: boolean) => {
      const onError = (error: unknown) => toastError(error, t('quickMatch.alertError'))
      if (next) start({ body: { duration: alertDuration } }, { onError })
      else stop(undefined, { onError })
    },
    [alertDuration, start, stop, t],
  )
  const setDuration = useCallback(
    (duration: AlertDuration) => extend({ body: { duration } }, { onError: (error) => toastError(error, t('quickMatch.alertError')) }),
    [extend, t],
  )
  return {
    known: served !== undefined,
    /** Sa carte, telle que les autres la voient ; `null` pour un invité. */
    card,
    visible,
    /** `null` : au hasard. */
    topic,
    alerted,
    alertDuration,
    waiting,
    changingVisible,
    changingTopic,
    changingAlert: starting || stopping,
    /** La durée en cours d'envoi. */
    changingDuration: extending ? extension?.body.duration : undefined,
    setVisible,
    setTopic,
    setAlerted,
    setDuration,
  }
}

export type MyQuickMatch = ReturnType<typeof useMyQuickMatch>
