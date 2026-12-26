import { useState } from 'react'
import { MobileSheet, ListGroup, ListRow, RadioGroup, tokens, type CategoryCode } from '@/design-system'
import { LANGUAGE_NAME, categoryKey, t, useT } from '@/lib/i18n'

export const UNIVERSES = Object.keys(tokens.category) as CategoryCode[]
/** Nom de l'univers dans la langue courante (lu au rendu). */
export const universeLabel = (category: CategoryCode) => t(categoryKey(category))

export const LANGUAGES = [
  { value: 'fr', label: LANGUAGE_NAME.fr },
  { value: 'en', label: LANGUAGE_NAME.en },
] as const

/** Univers : 17 choix, la feuille se ferme au choix. */
export function UniverseSheet({
  open,
  value,
  onClose,
  onChange,
  busy = false,
}: {
  open: boolean
  value: CategoryCode | null
  onClose: () => void
  onChange: (category: CategoryCode) => void | Promise<unknown>
  busy?: boolean
}) {
  const t = useT()
  const [picked, setPicked] = useState<CategoryCode>()
  return (
    <MobileSheet open={open} onClose={onClose} title={t('topics.universes')} tall>
      <RadioGroup label={t('topics.universes')}>
        <ListGroup>
          {UNIVERSES.map((option, index) => (
            <ListRow
              key={option}
              label={universeLabel(option)}
              control="radio"
              on={value === option}
              loading={busy && picked === option}
              disabled={busy}
              onToggle={() => {
                setPicked(option)
                const result = onChange(option)
                if (result instanceof Promise) void result.then(onClose).catch(() => undefined)
                else onClose()
              }}
              last={index === UNIVERSES.length - 1}
            />
          ))}
        </ListGroup>
      </RadioGroup>
    </MobileSheet>
  )
}
