import { View } from 'react-native'
import { Avatar } from '../atoms/avatar'
import { Button } from '../atoms/button'
import { Pill } from '../atoms/pill'
import { PressableScale } from '../atoms/pressable-scale'
import { Text } from '../atoms/text'
import { CaretRightIcon } from '../icons'
import { HAIRLINE } from '../theme/hairline'
import { useTheme } from '../theme/theme-provider'
import { tokens } from '../tokens.generated'
import { useT } from '@/lib/i18n'

export interface ReportCardProps {
  /** Motifs, dans l'ordre servi : c'est par eux que la carte se lit. */
  reasons: readonly string[]
  comment?: string
  /** Précision sous le commentaire, par exemple le pseudonyme porté alors. */
  note?: string
  /** Issue d'un signalement clos. */
  outcome?: string
  /** Clore ce signalement, tant qu'il attend : à la place de l'issue. */
  onClose?: () => void
  /** D'où et quand : « Pendant une partie · Hier ». */
  context: string
  /** Auteur du signalement ; `undefined` : son compte est supprimé. */
  author?: { name: string; src?: string }
  onOpenAuthor?: () => void
}

/** Un signalement à juger : le motif et ce qui est reproché, puis son auteur, dont la ligne ouvre la fiche. */
export function ReportCard({ reasons, comment, note, outcome, onClose, context, author, onOpenAuthor }: ReportCardProps) {
  const t = useT()
  const { colors, radius } = useTheme()
  const name = author?.name ?? t('moderation.reporterDeleted')
  const row = { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] } as const
  const written = (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text variant="callout" weight="600" numberOfLines={1}>
        {name}
      </Text>
      <Text variant="caption" color="muted" numberOfLines={1}>
        {context}
      </Text>
    </View>
  )
  return (
    <View style={{ overflow: 'hidden', borderRadius: radius.lg, backgroundColor: colors.surface }}>
      <View style={{ gap: tokens.space[2], padding: tokens.space[5] }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: tokens.space[4] }}>
          <Text variant="headline" style={{ flexShrink: 1 }}>
            {reasons.join(', ')}
          </Text>
          {outcome ? (
            <Pill>{outcome}</Pill>
          ) : onClose ? (
            <Button
              variant="plain"
              size="S"
              accessibilityLabel={t('moderation.closeReportLabel', { reasons: reasons.join(', ') })}
              onPress={onClose}
              style={{ marginVertical: -tokens.space[2], marginRight: -tokens.space[3] }}
            >
              {t('moderation.close')}
            </Button>
          ) : null}
        </View>
        {comment && <Text>{comment}</Text>}
        {note && (
          <Text variant="callout" color="muted">
            {note}
          </Text>
        )}
      </View>
      <View style={{ height: HAIRLINE, backgroundColor: colors.border }} />
      {author ? (
        <PressableScale accessibilityRole="button" accessibilityLabel={`${name}, ${context}`} pressedScale={1} ripple onPress={onOpenAuthor} style={row}>
          <Avatar name={author.name} src={author.src} size="sm" decorative />
          {written}
          <CaretRightIcon size={14} color={colors.muted} />
        </PressableScale>
      ) : (
        <View style={row}>{written}</View>
      )}
    </View>
  )
}
