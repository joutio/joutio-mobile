import { TierMedal } from '../atoms/tier-medal'
import type { Icon } from '../icons'
import { useTheme } from '../theme/theme-provider'
import type { TierCode } from '../tokens.generated'
import { UnlockContent } from './unlock-content'
import { useT } from '@/lib/i18n'

export interface BadgeUnlockProps {
  tier: TierCode
  /** Nom du badge. */
  badge: string
  /** Famille, par exemple `Rapidité`. */
  family: string
  /** Icône de la famille. */
  icon: Icon
  text: string
  next?: TierCode
  /** Suite de « Prochain : Platine », par exemple `à 100 réponses rapides.` */
  nextRule?: string
}

/** Un déblocage par badge gagné, dans `UnlockSequence` : le badge tombe, puis ressort. */
export function BadgeUnlock({ tier, badge, family, icon: FamilyIcon, text, next, nextRule }: BadgeUnlockProps) {
  const t = useT()
  const { colors } = useTheme()
  return (
    <UnlockContent
      tier={tier}
      crumbLead={<FamilyIcon size={16} weight="fill" color={colors.muted} />}
      crumbFrom={family}
      hero={<TierMedal tier={tier} icon={FamilyIcon} size={160} />}
      heroMotion="drop"
      eyebrow={t('ds.newBadge')}
      headline={badge}
      text={text}
      next={next && nextRule ? { tier: next, rule: nextRule, preview: <TierMedal tier={next} icon={FamilyIcon} size={48} state="locked" /> } : undefined}
    />
  )
}
