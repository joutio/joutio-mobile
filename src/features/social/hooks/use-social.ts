import { useBlockPlayer as useBlockAction, useFollowPlayer as useFollowAction, useUnblockPlayer, useUnfollowPlayer } from '@joutio/client/player'
import { toast } from '@/design-system'
import { useT } from '@/lib/i18n'

/** Suivre / ne plus suivre un joueur ; l'écran se relit sur son signal, un refus s'affiche en toast. */
export function useFollowPlayer(playerId: string) {
  const t = useT()
  const follow = useFollowAction()
  const unfollow = useUnfollowPlayer()
  return {
    isPending: follow.isPending || unfollow.isPending,
    mutate: (next: boolean) =>
      (next ? follow : unfollow)
        .mutateAsync({ path: { playerId } })
        .then(undefined, () => void toast.error(next ? t('mobile.social.followFailed') : t('mobile.social.unfollowFailed'), { description: t('home.errorText') })),
  }
}

/** Bloquer / débloquer un joueur (le serveur retire les suivis), avec ses toasts. */
export function useBlockPlayer(player: { playerId: string; pseudonym: string }) {
  const t = useT()
  const block = useBlockAction()
  const unblock = useUnblockPlayer()
  return {
    isPending: block.isPending || unblock.isPending,
    isSuccess: block.isSuccess || unblock.isSuccess,
    mutate: (next: boolean, onDone?: () => void) =>
      (next ? block : unblock).mutateAsync({ path: { playerId: player.playerId } }).then(
        () => {
          toast.success(t(next ? 'player.blockedToast' : 'player.unblockedToast', { name: player.pseudonym }))
          onDone?.()
        },
        () => void toast.error(t(next ? 'player.blockError' : 'player.unblockError'), { description: t('home.errorText') }),
      ),
  }
}
