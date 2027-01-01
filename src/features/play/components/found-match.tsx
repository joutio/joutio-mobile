import { useCancelRoom, useRoomScreen, type DuelPlayerCard } from '@joutio/client/game'
import type { TopicItem } from '@joutio/client/topics'
import { useToastSuppression } from '@/design-system'
import { useVersusTransition } from '@/features/duel/lib/versus-transition'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { MatchmakingStage } from './matchmaking-stage'

export interface FoundMatchProps {
  roomId: string
  opponent: DuelPlayerCard
  topic: TopicItem | null
  /** Le joueur ne cherchait pas sur cet écran : ce qui se passe. */
  announce?: string
  /** Le duel prend la place de l'écran en cours, au lieu de s'empiler. */
  replace: boolean
  onCancelled: () => void
}

/** L'adversaire, avant le face-à-face : la partie s'annule encore. Au hasard, le sujet est celui que le salon a tiré. */
export function FoundMatch({ roomId, opponent, topic, announce, replace, onCancelled }: FoundMatchProps) {
  const t = useT()
  useToastSuppression()
  const room = useRoomScreen(roomId)
  const startFromRoom = useVersusTransition((versus) => versus.startFromRoom)
  const cancel = useCancelRoom()
  return (
    <MatchmakingStage
      found
      topic={topic ?? room.data?.topic ?? null}
      opponent={opponent}
      announce={announce}
      cancelling={cancel.isPending || cancel.isSuccess}
      onCancelMatch={() => cancel.mutate({ path: { roomId } }, { onSuccess: onCancelled, onError: (error) => toastError(error, t('mm.cancelMatchFailed')) })}
      onSettled={() => startFromRoom(roomId, { replace })}
    />
  )
}
