import { acquisitionDay, cosmeticOf, type AvatarScreen, type AvatarStyle } from '@joutio/client/player'
import type { RewardState } from '@/design-system'
import { currentLanguage, t } from '@/lib/i18n'

/** Styles d'avatar, dans l'ordre de l'éditeur. */
export const AVATAR_STYLES = (): { style: AvatarStyle; title: string }[] => [
  { style: 'BASE', title: t('mobile.avatar.styleBase') },
  { style: 'MICAH', title: 'Micah' },
  { style: 'LORELEI', title: 'Lorelei' },
  { style: 'NOTIONISTS', title: 'Notionists' },
]

/** Un style dans l'éditeur : son état, sa règle et, verrouillé, son avancement. */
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
 * Chaque style pour le joueur, selon son équipement (accès jugés par le serveur) : porté, débloqué, verrouillé ou Premium. La règle et
 * l'avancement d'un style qui se gagne sont ceux de son article du Coffre.
 */
export function avatarStylesOf({ loadout, cosmetics }: AvatarScreen): AvatarStyleEntry[] {
  const worn = loadout.avatar?.style ?? 'BASE'
  const language = currentLanguage()
  const earnable = cosmetics.map((cosmetic) => cosmeticOf(cosmetic, t, language))
  return AVATAR_STYLES().map(({ style, title }) => {
    const access = loadout.styles.find((item) => item.style === style)?.state ?? 'PREMIUM_LOCKED'
    const usable = access === 'AVAILABLE'
    const state: RewardState = usable ? (style === worn ? 'active' : 'unlocked') : access === 'REWARD_LOCKED' ? 'locked' : 'premium'
    const entry = { style, title, state, usable }
    const article = earnable.find(({ avatarStyle }) => avatarStyle === style)
    if (article?.acquiredAt) return { ...entry, rule: t('collection.earnedOn', { date: acquisitionDay(article.acquiredAt, language) }) }
    if (article?.badge && !usable)
      return {
        ...entry,
        rule: [article.badge.criterion, article.premiumNote].filter(Boolean).join(' '),
        progress: article.badge.progress,
        progressLabel: article.badge.count,
      }
    return { ...entry, rule: style === 'BASE' ? t('avatar.ruleFree') : t('avatar.rulePremium') }
  })
}
