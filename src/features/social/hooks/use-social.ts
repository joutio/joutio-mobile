import { useHeadToHead as useLibHeadToHead, usePlayerProfile as useLibPlayerProfile } from '@joutio/client/profile'
import { useBlockPlayer as useLibBlockPlayer, useFollowPlayer as useLibFollowPlayer, useUnblockPlayer, useUnfollowPlayer } from '@joutio/client/social'
import { toast } from '@/design-system'
import { useSessionUserId } from '@/features/auth'
import { useT } from '@/lib/i18n'

/** Fiche publique d'un joueur ; `enabled` faux ou identifiant vide : aucune lecture. */
export function usePlayerProfile(userId: string, enabled = true) {
  return useLibPlayerProfile(enabled && userId ? userId : undefined, useSessionUserId())
}

/** Fiche du joueur connecté (compteurs d'abonnements pour l'écran Social). */
export function useMyProfile(enabled = true) {
  return usePlayerProfile(useSessionUserId() ?? '', enabled)
}

/** Suivre / ne plus suivre un joueur (`follow-player`, `unfollow-player`, changement optimiste) ; un refus en toast. */
export function useFollowPlayer(userId: string) {
  const t = useT()
  const meId = useSessionUserId() ?? ''
  const follow = useLibFollowPlayer(meId)
  const unfollow = useUnfollowPlayer(meId)
  return {
    isPending: follow.isPending || unfollow.isPending,
    mutate: (next: boolean) =>
      (next ? follow : unfollow).mutate(
        { userId },
        {
          onError: () => toast.error(next ? t('mobile.social.followFailed') : t('mobile.social.unfollowFailed'), { description: t('home.errorText') }),
        },
      ),
  }
}

/** Bloquer / débloquer un joueur (`block-player`, `unblock-player` ; le serveur retire les suivis), avec ses toasts. */
export function useBlockPlayer(player: { userId: string; pseudonym: string }) {
  const t = useT()
  const meId = useSessionUserId() ?? ''
  const block = useLibBlockPlayer(meId)
  const unblock = useUnblockPlayer(meId)
  return {
    isPending: block.isPending || unblock.isPending,
    mutate: (next: boolean) =>
      (next ? block : unblock).mutate(
        { userId: player.userId },
        {
          onSuccess: () => toast.success(t(next ? 'player.blockedToast' : 'player.unblockedToast', { name: player.pseudonym })),
          onError: () => toast.error(t(next ? 'player.blockError' : 'player.unblockError'), { description: t('home.errorText') }),
        },
      ),
  }
}

/** Bilan des duels communs, du point de vue du joueur connecté (`against` = l'autre joueur). */
export function useHeadToHead(against: string) {
  return useLibHeadToHead(useSessionUserId(), against)
}
