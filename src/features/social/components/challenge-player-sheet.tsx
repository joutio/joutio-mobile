import { useRef } from 'react'
import { useChallengePlayer } from '@/features/play/hooks/use-play'
import { TopicPickerSheet } from '@/features/topics/components/topic-picker-sheet'
import type { PlayerCard } from '@joutio/client/player'
import { useT } from '@/lib/i18n'

/**
 * « Défier <joueur> » (`fiche-joueur.md` § 2), partagée par Social et la Fiche joueur : le choix d'un sujet envoie le
 * défi ; le toast « Défi envoyé » vient de `useChallengePlayer`.
 */
export function ChallengePlayerSheet({ player, onClose, onSent }: { player: PlayerCard | null; onClose: () => void; onSent?: () => void }) {
  const t = useT()
  // Le joueur reste affiché pendant la fermeture : le titre ne disparaît pas avant la feuille.
  const shown = useRef(player)
  if (player) shown.current = player
  const target = shown.current
  const challenge = useChallengePlayer()
  return (
    <TopicPickerSheet
      open={Boolean(player)}
      onClose={onClose}
      title={target ? t('player.challengeTitle', { name: target.pseudonym }) : t('player.challenge')}
      busy={challenge.isPending}
      onPick={(topic) => {
        if (!target || challenge.isPending) return
        challenge.mutate(
          { topic, opponent: target },
          {
            onSuccess: () => {
              onSent?.()
              onClose()
            },
          },
        )
      }}
    />
  )
}
