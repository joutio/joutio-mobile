import { useTakeOffTitle, useWearTitle as useWearAction } from '@joutio/client/player'
import { useFollowTopic as useFollowAction, useUnfollowTopic } from '@joutio/client/topics'
import { useT } from '@/lib/i18n'
import { toastError } from '@/lib/errors'

/** Suivre / ne plus suivre un sujet ; l'écran se relit sur son signal, un refus s'affiche en toast. */
export function useFollowTopic(topicId: string) {
  const t = useT()
  const follow = useFollowAction()
  const unfollow = useUnfollowTopic()
  return {
    isPending: follow.isPending || unfollow.isPending,
    mutate: (next: boolean) =>
      // Par la promesse : elle rend la main au dialog, et le refus s'annonce même si la ligne a disparu.
      (next ? follow : unfollow)
        .mutateAsync({ path: { topicId } })
        .then(undefined, (error) => void toastError(error, next ? t('topic.followError') : t('topic.unfollowError'))),
  }
}

/** Un titre : le palier d'un sujet. */
export interface TitleChoice {
  topicId: string
  tier: string
}

/** Porter un titre (`null` : retirer le titre porté) ; les écrans qui le montrent se relisent sur `COLLECTION`. */
export function useWearTitle() {
  const t = useT()
  const wear = useWearAction()
  const takeOff = useTakeOffTitle()
  return {
    isPending: wear.isPending || takeOff.isPending,
    /** Le titre en cours d'envoi. */
    wearing: wear.isPending ? (wear.variables?.body ?? null) : null,
    /** Un retrait n'envoie aucun titre : c'est la ligne du titre porté qui charge. */
    takingOff: takeOff.isPending,
    mutate: (title: TitleChoice | null, then?: { onSuccess?: () => void }) =>
      title
        ? wear.mutate({ body: title }, { onSuccess: then?.onSuccess, onError: (error) => toastError(error, t('topic.wearTitleError')) })
        : takeOff.mutate(undefined, { onSuccess: then?.onSuccess, onError: (error) => toastError(error, t('topic.removeTitleError')) }),
  }
}
