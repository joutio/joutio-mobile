import { useArrivalToasts, type PlayerCard } from '@joutio/client/player'
import { useCallback } from 'react'
import { toast, useToastStore } from '@/design-system'
import { useT } from '@/lib/i18n'
import { useAppVisible } from '@/lib/visibility'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'

/** Un joueur suivi arrive en ligne (`toast.md`) : le toucher ouvre sa fiche, d'où le défier. App au premier plan, hors duel. */
export function ArrivalsRuntime() {
  const t = useT()
  const immersive = useToastStore((state) => state.suspended > 0)
  const announce = useCallback(
    (player: PlayerCard) => {
      const name = player.pseudonym
      toast.show({
        id: `arrival:${player.playerId}`,
        title: t('presence.arrived', { name }),
        actor: { name, src: playerAvatar(player) },
        onPress: () => router.push({ pathname: '/home/player/[id]', params: { id: player.playerId } }),
      })
    },
    [t],
  )
  useArrivalToasts(useAppVisible() && !immersive, announce)
  return null
}
