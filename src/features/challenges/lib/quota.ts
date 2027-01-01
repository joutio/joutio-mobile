import { premiumOfferOf, quotaRefusalOf } from '@joutio/client/account'
import { LightningIcon, showDialog } from '@/design-system'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { t } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

/**
 * Limite atteinte (`social.md` § 3) : `Dialog` Voir mes défis, Passer Premium (quand Premium monte le plafond), Fermer.
 * Le plafond vient du refus.
 * `onLeave` ferme les feuilles de l'écran quitté par « Voir mes défis » : un onglet reste monté, sa feuille resterait
 * par-dessus les défis. Vrai si l'erreur était un dépassement (défis en attente ou salons ouverts), déjà affiché.
 */
export function showQuotaDialog(error: unknown, onLeave?: () => void): boolean {
  const refusal = quotaRefusalOf(error)
  if (refusal?.problem !== 'challenges' && refusal?.problem !== 'rooms') return false
  const rooms = refusal.problem === 'rooms'
  const { limit } = refusal
  const offer = premiumOfferOf(error)
  showDialog({
    title: rooms ? t('play.roomQuotaTitle') : t('play.challengeQuotaTitle'),
    message: rooms ? t('play.roomQuotaText', { limit }) : t('play.challengeQuotaText', { limit }),
    icon: LightningIcon,
    tone: 'accent',
    actions: [
      {
        label: t('play.seeChallenges'),
        variant: 'filled',
        tone: 'accent',
        onPress: () => {
          onLeave?.()
          router.navigate({ pathname: '/social', params: { tab: rooms ? 'rooms' : 'challenges' } })
        },
      },
      ...(offer
        ? [{ label: t('play.goPremium'), variant: 'tinted' as const, tone: 'accent' as const, onPress: () => usePremiumSheet.getState().show(offer) }]
        : []),
      { label: t('play.close'), variant: 'plain', tone: 'neutral' },
    ],
  })
  return true
}
