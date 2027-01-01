import { useCloseQuickMatch, useOpenQuickMatch, useQuickMatch } from '@joutio/client/home'
import type { TopicItem } from '@joutio/client/topics'
import { useCallback } from 'react'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { useQuickMatchStore } from '../lib/quick-match-store'

/**
 * Sa partie rapide, telle que l'éclair et Jouer la montrent et la changent : partant ou non, et sur quel sujet (`null` au hasard). Le
 * sujet choisi avant d'être partant est gardé pour l'ouverture.
 */
export function useMyQuickMatch() {
  const t = useT()
  const served = useQuickMatch()
  const chosen = useQuickMatchStore((state) => state.topic)
  const { mutate: open, isPending: opening } = useOpenQuickMatch()
  const { mutate: close, isPending: closing } = useCloseQuickMatch()
  const ready = served?.ready ?? false
  const topic = ready ? (served?.topic ?? null) : chosen

  const launch = useCallback(
    (next: TopicItem | null) =>
      open(
        { body: { topicId: next?.topicId ?? null } },
        {
          onSuccess: ({ quickMatchId }) => useQuickMatchStore.setState({ opened: quickMatchId }),
          onError: (error) => toastError(error, t('quickMatch.readyError')),
        },
      ),
    [open, t],
  )
  const setReady = useCallback(
    (next: boolean) => {
      if (next) {
        launch(topic)
        return
      }
      useQuickMatchStore.setState({ opened: null })
      close(undefined, { onError: (error) => toastError(error, t('quickMatch.readyError')) })
    },
    [close, launch, t, topic],
  )
  const setTopic = useCallback(
    (next: TopicItem | null) => {
      useQuickMatchStore.setState({ topic: next })
      if (ready) launch(next)
    },
    [launch, ready],
  )
  return {
    card: served?.card ?? null,
    waiting: served?.waiting ?? 0,
    known: served !== undefined,
    ready,
    topic,
    pending: opening || closing,
    setReady,
    setTopic,
  }
}
