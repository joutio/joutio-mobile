import { type TierCode } from '@/design-system'
import { currentLanguage, dayLabel as sharedDayLabel, formatDate, formatNumber as formatNumberIn, t, tierKey } from '@/lib/i18n'

/** `2 418` en français, `2,418` en anglais : langue courante de l'app. */
export const formatNumber = (value: number) => formatNumberIn(value, currentLanguage())

/** Nom du palier dans la langue courante (`tokens.tier[*].label` reste le français du lab). */
export const tierLabel = (tier: TierCode) => t(tierKey(tier))

/** Premier jour d'un mois de classement (`AAAA-MM`), décalé de `offset` mois, en UTC comme le serveur. */
function monthStart(month: string, offset = 0) {
  const [year = 1970, index = 1] = month.split('-').map(Number)
  return Date.UTC(year, index - 1 + offset, 1)
}

const monthLabel = (instant: number) => formatDate(instant, currentLanguage(), { month: 'long', timeZone: 'UTC' })

/** Nom d'un mois de classement (`AAAA-MM`) : « novembre ». */
export const monthName = (month: string) => monthLabel(monthStart(month))

/** Légende du classement du mois (`AAAA-MM`) : « XP gagnée en novembre · Mondial · remise à zéro le 1er décembre ». */
export const monthlyLegend = (month: string) => t('mobile.rankings.monthlyLegend', { month: monthName(month), next: monthLabel(monthStart(month, 1)) })

/** Jour d'un groupe de parties : Aujourd'hui, Hier, le nom du jour dans la semaine, puis « Dimanche 25 oct. ». */
export function dayLabel(date: Date, now = new Date()) {
  return sharedDayLabel(date, currentLanguage(), { today: t('topic.today'), yesterday: t('topic.yesterday') }, now)
}
