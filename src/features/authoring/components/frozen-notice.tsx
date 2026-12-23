import type { CreationQuotaItem } from '@joutio/client/workshop'
import type { StyleProp, ViewStyle } from 'react-native'
import { LockSimpleIcon, Notice } from '@/design-system'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { useT } from '@/lib/i18n'

/**
 * Sujets gelés (`creation.md` § 3) : sans Premium, au-delà du plafond de sujets publiés, les sujets publiés restent
 * jouables mais ne se modifient plus. Repasser en brouillon jusqu'au plafond, ou Premium, lève le gel. Les nombres
 * viennent des plafonds de l'atelier (`quota` de Mes sujets).
 */
export function FrozenNotice({ quota, style }: { quota: CreationQuotaItem; style?: StyleProp<ViewStyle> }) {
  const t = useT()
  const show = usePremiumSheet((state) => state.show)
  return (
    <Notice
      tone="info"
      icon={LockSimpleIcon}
      title={t('workshop.frozenTitle')}
      message={t('workshop.frozenText', { count: quota.publishedTopics, max: quota.maxPublishedTopics })}
      action={{
        label: t('play.goPremium'),
        onPress: () => show({ reason: 'frozen', limit: quota.maxPublishedTopics, premiumLimit: quota.premiumMaxPublishedTopics }),
      }}
      style={style}
    />
  )
}
