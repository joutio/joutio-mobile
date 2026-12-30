import { STAFF_MEDIA_SORTS, STAFF_MEDIA_SOURCES, STAFF_MEDIA_USES, type StaffMediaFilter, type StaffMediaSort, type StaffMediaUse } from '@joutio/client/moderation'
import type { MessageKey } from '@joutio/client/core/i18n'
import { View } from 'react-native'
import { Chip, ListGroup, ListRow, RadioGroup, SectionHeader, tokens } from '@/design-system'
import { useT } from '@/lib/i18n'

interface ChoiceProps<T extends string> {
  title: string
  options: readonly { value: T; label: MessageKey }[]
  value: T
  onChange: (value: T) => void
}

function Choice<T extends string>({ title, options, value, onChange }: ChoiceProps<T>) {
  const t = useT()
  return (
    <View style={{ gap: tokens.space[4] }}>
      <SectionHeader title={title} />
      <ListGroup>
        <RadioGroup label={title}>
          {options.map((option, index) => (
            <ListRow key={option.value} label={t(option.label)} control="radio" on={option.value === value} onToggle={() => onChange(option.value)} last={index === options.length - 1} />
          ))}
        </RadioGroup>
      </ListGroup>
    </View>
  )
}

export interface MediaFiltersFormProps {
  filter: StaffMediaFilter
  onFilter: (filter: StaffMediaFilter) => void
  sort: StaffMediaSort
  onSort: (sort: StaffMediaSort) => void
}

/** Utilisation (plusieurs, qui s'ajoutent), qui l'a ajoutée et tri : contenu du sheet « Trier et filtrer » de Modération › Médias. */
export function MediaFiltersForm({ filter, onFilter, sort, onSort }: MediaFiltersFormProps) {
  const t = useT()
  const toggle = (use: StaffMediaUse) => onFilter({ ...filter, uses: filter.uses.includes(use) ? filter.uses.filter((value) => value !== use) : [...filter.uses, use] })
  return (
    <View style={{ gap: tokens.space[6] }}>
      <View style={{ gap: tokens.space[4] }}>
        <SectionHeader title={t('moderation.mediaUse')} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] }}>
          {STAFF_MEDIA_USES.map(({ value, label }) => (
            <Chip key={value} selected={filter.uses.includes(value)} onPress={() => toggle(value)}>
              {t(label)}
            </Chip>
          ))}
        </View>
      </View>
      <Choice title={t('moderation.mediaAddedBy')} options={STAFF_MEDIA_SOURCES} value={filter.source} onChange={(source) => onFilter({ ...filter, source })} />
      <Choice title={t('topics.sortBy')} options={STAFF_MEDIA_SORTS} value={sort} onChange={onSort} />
    </View>
  )
}
