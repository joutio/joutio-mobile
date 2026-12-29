import { SUSPENSION_REASONS, suspensionReasonLabel, type SuspensionReason } from '@joutio/client/moderation'
import { ListGroup, ListRow, MobileSheet, RadioGroup } from '@/design-system'
import { useT } from '@/lib/i18n'

type SuspensionReasonSheetProps = {
  open: boolean
  onClose: () => void
  value: SuspensionReason | undefined
  onChange: (reason: SuspensionReason) => void
}

/** Le motif d'une suspension, choisi parmi ceux que le joueur lira. */
export function SuspensionReasonSheet({ open, onClose, value, onChange }: SuspensionReasonSheetProps) {
  const t = useT()
  return (
    <MobileSheet open={open} onClose={onClose} title={t('moderation.reason')}>
      <RadioGroup label={t('moderation.reason')}>
        <ListGroup>
          {SUSPENSION_REASONS.map((reason, index) => (
            <ListRow
              key={reason}
              label={suspensionReasonLabel(reason, t)}
              control="radio"
              on={value === reason}
              onToggle={() => onChange(reason)}
              last={index === SUSPENSION_REASONS.length - 1}
            />
          ))}
        </ListGroup>
      </RadioGroup>
    </MobileSheet>
  )
}
