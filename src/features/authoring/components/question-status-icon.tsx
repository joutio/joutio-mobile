import type { QuestionStatus } from '@joutio/client/workshop'
import { ArchiveIcon, CheckCircleIcon, HourglassMediumIcon, ProhibitIcon, useTheme, XCircleIcon, type Icon } from '@/design-system'

/** Statut à gauche de la ligne, en icône pleine ; le sous-titre le dit aussi en toutes lettres. */
const STATUS_ICON: Record<QuestionStatus, { icon: Icon; color: 'correct' | 'accentInk' | 'wrong' | 'muted' }> = {
  ARCHIVED: { icon: ArchiveIcon, color: 'muted' },
  APPROVED: { icon: CheckCircleIcon, color: 'correct' },
  PENDING: { icon: HourglassMediumIcon, color: 'accentInk' },
  SUSPENDED: { icon: ProhibitIcon, color: 'wrong' },
  REJECTED: { icon: XCircleIcon, color: 'wrong' },
}

export function StatusIcon({ status }: { status: QuestionStatus }) {
  const { colors } = useTheme()
  const { icon: StatusGlyph, color } = STATUS_ICON[status]
  return <StatusGlyph size={20} weight="fill" color={colors[color]} />
}
