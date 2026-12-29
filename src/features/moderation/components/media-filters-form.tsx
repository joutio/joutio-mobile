import { STAFF_MEDIA_ORIGINS, STAFF_MEDIA_SORTS, STAFF_MEDIA_USAGES, type StaffMediaFilter, type StaffMediaSort } from '@joutio/client/moderation'
import type { MessageKey } from '@joutio/client/core/i18n'
import { View } from 'react-native'
import { ListGroup, ListRow, RadioGroup, SectionHeader, tokens, UserMinusIcon } from '@/design-system'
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

/** Origine, utilisation, envoyeur et tri : contenu de la feuille Filtres de Modération › Médias. */
export function MediaFiltersForm({ filter, onFilter, sort, onSort }: MediaFiltersFormProps) {
  const t = useT()
  return (
    <View style={{ gap: tokens.space[6] }}>
      <Choice title={t('moderation.mediaOrigin')} options={STAFF_MEDIA_ORIGINS} value={filter.origin} onChange={(origin) => onFilter({ ...filter, origin })} />
      <Choice title={t('moderation.mediaUsage')} options={STAFF_MEDIA_USAGES} value={filter.usage} onChange={(usage) => onFilter({ ...filter, usage })} />
      <View style={{ gap: tokens.space[4] }}>
        <SectionHeader title={t('moderation.mediaUploader')} />
        <ListGroup>
          <ListRow icon={UserMinusIcon} label={t('moderation.reporterDeleted')} control="toggle" on={filter.deletedUploader} onToggle={() => onFilter({ ...filter, deletedUploader: !filter.deletedUploader })} last />
        </ListGroup>
      </View>
      <Choice title={t('topics.sortBy')} options={STAFF_MEDIA_SORTS} value={sort} onChange={onSort} />
    </View>
  )
}
