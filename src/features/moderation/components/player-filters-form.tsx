import {
  MODERATION_PLAYER_REASONS,
  MODERATION_PLAYER_REPORTS,
  MODERATION_PLAYER_SORTS,
  MODERATION_PLAYER_STATES,
  playerReasonLabel,
  togglePlayerReason,
  type ModerationPlayerFilter,
  type ModerationPlayerSort,
} from '@joutio/client/moderation'
import type { MessageKey } from '@joutio/client/core/i18n'
import { View } from 'react-native'
import { Chip, CrownSimpleIcon, ListGroup, ListRow, RadioGroup, SectionHeader, ShieldCheckIcon, tokens } from '@/design-system'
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
    <ListGroup>
      <RadioGroup label={title}>
        {options.map((option, index) => (
          <ListRow key={option.value} label={t(option.label)} control="radio" on={option.value === value} onToggle={() => onChange(option.value)} last={index === options.length - 1} />
        ))}
      </RadioGroup>
    </ListGroup>
  )
}

export interface PlayerFiltersFormProps {
  filter: ModerationPlayerFilter
  onFilter: (filter: ModerationPlayerFilter) => void
  sort: ModerationPlayerSort
  onSort: (sort: ModerationPlayerSort) => void
}

/** Signalements, motifs, compte et tri : contenu de la feuille Filtres de Modération › Joueurs. */
export function PlayerFiltersForm({ filter, onFilter, sort, onSort }: PlayerFiltersFormProps) {
  const t = useT()
  const section = { gap: tokens.space[4] }
  return (
    <View style={{ gap: tokens.space[6] }}>
      <View style={section}>
        <SectionHeader title={t('workshop.reports')} />
        <Choice title={t('workshop.reports')} options={MODERATION_PLAYER_REPORTS} value={filter.reports} onChange={(reports) => onFilter({ ...filter, reports })} />
      </View>
      <View style={section}>
        <SectionHeader title={t('moderation.reasons')} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[3] }}>
          {MODERATION_PLAYER_REASONS.map((reason) => (
            <Chip key={reason} selected={filter.reasons.includes(reason)} onPress={() => onFilter({ ...filter, reasons: togglePlayerReason(filter.reasons, reason) })}>
              {playerReasonLabel(reason, t)}
            </Chip>
          ))}
        </View>
      </View>
      <View style={section}>
        <SectionHeader title={t('settings.account')} />
        <Choice title={t('settings.account')} options={MODERATION_PLAYER_STATES} value={filter.state} onChange={(state) => onFilter({ ...filter, state })} />
        <ListGroup>
          <ListRow icon={CrownSimpleIcon} label={t('premium.title')} control="toggle" on={filter.premium} onToggle={() => onFilter({ ...filter, premium: !filter.premium })} />
          <ListRow icon={ShieldCheckIcon} label={t('moderation.staff')} control="toggle" on={filter.staff} onToggle={() => onFilter({ ...filter, staff: !filter.staff })} last />
        </ListGroup>
      </View>
      <View style={section}>
        <SectionHeader title={t('topics.sortBy')} />
        <Choice title={t('topics.sortBy')} options={MODERATION_PLAYER_SORTS} value={sort} onChange={onSort} />
      </View>
    </View>
  )
}
