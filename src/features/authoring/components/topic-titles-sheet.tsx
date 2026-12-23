import { zodResolver } from '@hookform/resolvers/zod'
import { titleLabel } from '@joutio/client/topics'
import {
  changedTitleLanguages,
  topicTitlesSchema,
  TITLE_MAX_LENGTH,
  titlesDraft,
  type TitleLanguage,
  type TitlesDraft,
  type TopicTitles,
  type WorkshopTopicScreen,
} from '@joutio/client/workshop'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Badge, Button, Field, MobileSheet, Segmented, Text, tokens } from '@/design-system'
import { formatNumber } from '@/features/topic/lib/format'
import { LANGUAGES } from './topic-sheets'
import { tierKey, useT } from '@/lib/i18n'

/**
 * Titres par palier (`creation.md` § 4, Titres, 2026-11-13) : le créateur nomme librement chacun des 7 paliers, en
 * français et en anglais. Un champ vide garde le repli « Or · Sujet », affiché en indication. Un seul Enregistrer,
 * actif quand le brouillon change ; chaque palier montre son seuil d'XP (`tiers` de Mon sujet).
 */
export function TopicTitlesSheet({
  open,
  topicName,
  titles,
  tiers,
  busy,
  onClose,
  onSave,
}: {
  open: boolean
  topicName: string
  titles: TopicTitles
  tiers: WorkshopTopicScreen['tiers']
  busy?: boolean
  onClose: () => void
  onSave: (draft: TitlesDraft) => void
}) {
  const t = useT()
  const [language, setLanguage] = useState<TitleLanguage>('fr')
  const form = useForm<TitlesDraft>({ resolver: zodResolver(topicTitlesSchema), mode: 'onChange', defaultValues: titlesDraft(titles) })
  const [french, english] = useWatch({ control: form.control, name: ['fr', 'en'] })
  useEffect(() => {
    if (!open) return
    setLanguage('fr')
    form.reset(titlesDraft(titles))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      title={t('workshop.titles')}
      subtitle={topicName}
      tall
      footer={
        <Button
          full
          loading={busy}
          disabled={!form.formState.isValid || changedTitleLanguages(titles, { fr: french, en: english }).length === 0}
          onPress={() => void form.handleSubmit(onSave)()}
        >
          {t('settings.save')}
        </Button>
      }
    >
      <View style={{ gap: tokens.space[4] }}>
        <Text variant="callout" color="muted">
          {t('workshop.titlesText', { topic: topicName })}
        </Text>
        <Segmented<TitleLanguage> label={t('settings.language')} options={LANGUAGES} value={language} onChange={setLanguage} />
        {tiers.map(({ tier, xpThreshold }) => (
          <View key={`${language}-${tier}`} style={{ gap: tokens.space[2] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] }}>
              <Badge variant="tier" tier={tier}>
                {t(tierKey(tier))}
              </Badge>
              <Text variant="caption" color="muted">
                {t('common.xp', { xp: formatNumber(xpThreshold) })}
              </Text>
            </View>
            <Controller
              control={form.control}
              name={`${language}.${tier}`}
              render={({ field }) => (
                <Field
                  label={t(language === 'en' ? 'workshop.titleLabelEn' : 'workshop.titleLabel', { tier: t(tierKey(tier)) })}
                  placeholder={
                    language === 'en'
                      ? titleLabel({ tier, topicName, custom: french[tier] }, 'fr')
                      : t('workshop.tierTitle', { tier: t(tierKey(tier)), topic: topicName })
                  }
                  value={field.value}
                  maxLength={TITLE_MAX_LENGTH}
                  counter={t('common.counter', { count: field.value.length, max: TITLE_MAX_LENGTH })}
                  onChangeText={field.onChange}
                />
              )}
            />
          </View>
        ))}
      </View>
    </MobileSheet>
  )
}
