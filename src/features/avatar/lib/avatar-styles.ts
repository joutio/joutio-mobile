import { badgeNameOf, type AvatarStyle, type MicahRewardItem, PlayerLocker } from '@joutio/client/player'
import type { RewardState } from '@/design-system'
import { formatNumber } from '@/features/topic/lib/format'
import { currentLanguage, formatDate, t } from '@/lib/i18n'

/** Styles d'avatar, dans l'ordre de l'éditeur. */
export const AVATAR_STYLES = (): { style: AvatarStyle; title: string }[] => [
  { style: 'BASE', title: t('mobile.avatar.styleBase') },
  { style: 'MICAH', title: 'Micah' },
  { style: 'LORELEI', title: 'Lorelei' },
  { style: 'NOTIONISTS', title: 'Notionists' },
]

/** Un style dans l'éditeur ou sur une carte de récompense : son état, sa règle et, verrouillé, son avancement. */
export interface AvatarStyleEntry {
  style: AvatarStyle
  title: string
  state: RewardState
  rule: string
  /** Le joueur peut le choisir. */
  usable: boolean
  progress?: number
  progressLabel?: string
}

/**
 * La carte Micah (`MicahRewardItem`) : débloquée par le badge d'assiduité, ou accessible par Premium. `usable` : le
 * joueur peut porter Micah ; `active` : il le porte.
 */
export function micahEntry(micah: MicahRewardItem, { usable, active }: { usable: boolean; active: boolean }): AvatarStyleEntry {
  const title = 'Micah'
  const rule = t('avatar.ruleMicah', { badge: badgeNameOf(micah, t), count: formatNumber(micah.target) })
  if (usable) {
    const when = micah.unlocked
      ? micah.earnedAt
        ? ` ${t('avatar.unlockedOn', { date: formatDate(new Date(micah.earnedAt), currentLanguage(), { day: 'numeric', month: 'short' }) })}`
        : ''
      : ` ${t('avatar.rulePremium')}`
    return { style: 'MICAH', title, state: active ? 'active' : 'unlocked', usable, rule: `${rule}${when}` }
  }
  const done = Math.min(micah.progress, micah.target)
  return {
    style: 'MICAH',
    title,
    state: 'locked',
    usable,
    rule,
    progress: Math.round((done / Math.max(1, micah.target)) * 100),
    progressLabel: t('mobile.common.progress', { done, target: micah.target }),
  }
}

/** Chaque style pour le joueur, selon le casier (accès jugés par player) : porté, débloqué, verrouillé ou Premium. */
export function avatarStylesOf(locker: PlayerLocker, micah: MicahRewardItem): AvatarStyleEntry[] {
  const worn = locker.avatar?.style ?? 'BASE'
  return AVATAR_STYLES().map(({ style, title }) => {
    const access = locker.styles.find((item) => item.style === style)?.state ?? 'PREMIUM_LOCKED'
    const usable = access === 'AVAILABLE'
    const active = usable && style === worn
    if (style === 'MICAH') return micahEntry(micah, { usable, active })
    const state: RewardState = active ? 'active' : usable ? 'unlocked' : access === 'REWARD_LOCKED' ? 'locked' : 'premium'
    return { style, title, state, usable, rule: style === 'BASE' ? t('avatar.ruleFree') : t('avatar.rulePremium') }
  })
}
