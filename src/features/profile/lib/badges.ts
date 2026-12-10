import {
  badgeFamiliesOf,
  badgeUnlockTextOf,
  type BadgeCollectionView,
  type BadgeFamily,
  type BadgeFamilySummary as FamilySummary,
  type BadgeView,
} from '@joutio/client/profile'
import type { Translator } from '@joutio/client/core/i18n'
import {
  CalendarCheckIcon,
  CompassIcon,
  CrownIcon,
  EyeIcon,
  FireIcon,
  GaugeIcon,
  GraduationCapIcon,
  MegaphoneIcon,
  SparkleIcon,
  StackIcon,
  SwordIcon,
  TargetIcon,
  UsersIcon,
  type Icon,
} from '@/design-system'

export { badgesSummary } from '@joutio/client/profile'

/** Emblème de chaque famille ; nom et définition dans les textes (`badges.family.*`). */
const ICONS: Record<BadgeFamily, Icon> = {
  VOLUME: SwordIcon,
  VICTORY: CrownIcon,
  MASTERY: GraduationCapIcon,
  EXPLOIT: SparkleIcon,
  SERIES: FireIcon,
  ASSIDUITY: CalendarCheckIcon,
  SOCIAL: UsersIcon,
  CHALLENGES: MegaphoneIcon,
  VISION: EyeIcon,
  PRECISION: TargetIcon,
  SPEED: GaugeIcon,
  EXPLORATION: CompassIcon,
  COLLECTION: StackIcon,
}

/** Une famille de la collection avec son emblème, pour `BadgeFamilyRow` et `RankLadder`. */
export type BadgeFamilySummary = FamilySummary & { icon: Icon }

const iconOf = (family: BadgeFamily) => ICONS[family] ?? SparkleIcon

export const familiesOf = (collection: BadgeCollectionView, t: Translator, language: string): BadgeFamilySummary[] =>
  badgeFamiliesOf(collection, t, language).map((family) => ({ ...family, icon: iconOf(family.family) }))

/** Écran de déblocage d'un badge (`BadgeUnlock`, `resultat.md` § 3). */
export const badgeUnlockOf = (badge: BadgeView, t: Translator) => ({ ...badgeUnlockTextOf(badge, t), icon: iconOf(badge.family) })
