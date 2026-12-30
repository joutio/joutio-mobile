import { createTopicRequest, useCreateTopic, useNewTopic, workshopTopicName } from '@joutio/client/workshop'
import { useState } from 'react'
import { View } from 'react-native'
import { BottomActions, Button, ListChecksIcon, ListGroup, ListRow, ParallaxScreen, Pill, SectionHeader, tokens, UsersThreeIcon } from '@/design-system'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useWorkshopCommand } from '../hooks/use-authoring'
import { useNewTopicSaved } from './new-topic-layout'
import { TopicImageSheets } from './topic-image-sheets'
import { TopicRows } from './topic-rows'
import { universeLabel, UniverseSheet } from './topic-sheets'

type TopicSheet = 'universe' | 'image' | 'pictogram'

/** « Mon sujet » avant son enregistrement (`creation.md` § 1) : tout se saisit, rien ne part avant « Enregistrer ». */
export function NewTopicScreen() {
  const t = useT()
  const language = useLanguage()
  const names = useNewTopic((state) => state.names)
  const category = useNewTopic((state) => state.category)
  const bannerUrl = useNewTopic((state) => state.bannerUrl)
  const pictogramUrl = useNewTopic((state) => state.pictogramUrl)
  const set = useNewTopic((state) => state.set)
  const createTopic = useCreateTopic()
  const save = useWorkshopCommand({ success: 'workshop.draftSaved', error: 'workshop.saveDraftError' })
  const saved = useNewTopicSaved()
  const [sheet, setSheet] = useState<TopicSheet>()
  const close = () => setSheet(undefined)

  const submit = () => {
    let topicId = ''
    save.leave(
      async () => {
        topicId = (await createTopic.mutateAsync({ body: createTopicRequest(useNewTopic.getState()) })).topicId
      },
      () => saved(topicId),
    )
  }

  return (
    <View style={{ flex: 1 }}>
      <ParallaxScreen
        image={bannerUrl ?? undefined}
        title={workshopTopicName(names, language, t)}
        eyebrow={category ? <Pill category={category}>{universeLabel(category)}</Pill> : undefined}
        onBack={() => router.back()}
        intro={
          <View style={{ flexDirection: 'row' }}>
            <Pill tone="neutral">{t('workshop.unsaved')}</Pill>
          </View>
        }
        bottomBar={
          <BottomActions>
            <Button full size="L" loading={save.pending} onPress={submit}>
              {t('workshop.saveDraft')}
            </Button>
          </BottomActions>
        }
      >
        <View style={{ gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}>
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('pending.topic')} />
            <TopicRows
              editable
              onName={() => router.push('/workshop/new/name')}
              onDescription={() => router.push('/workshop/new/description')}
              onUniverse={() => setSheet('universe')}
              onImage={() => setSheet('image')}
              onPictogram={() => setSheet('pictogram')}
              onTitles={() => router.push('/workshop/new/titles')}
            />
          </View>
          <View style={{ gap: tokens.space[3] }}>
            <SectionHeader title={t('workshop.content')} />
            <ListGroup surface="surface">
              <ListRow icon={ListChecksIcon} label={t('topic.questions')} control="chevron" onPress={() => router.push('/workshop/new/questions')} />
              <ListRow icon={UsersThreeIcon} label={t('workshop.team')} control="chevron" onPress={() => router.push('/workshop/new/team')} last />
            </ListGroup>
          </View>
        </View>
      </ParallaxScreen>

      <UniverseSheet open={sheet === 'universe'} value={category} onClose={close} onChange={(next) => set({ category: next })} />
      <TopicImageSheets
        open={sheet === 'universe' ? undefined : sheet}
        onClose={close}
        bannerUrl={bannerUrl ?? undefined}
        pictogramUrl={pictogramUrl ?? undefined}
        onBanner={(url) => {
          set({ bannerUrl: url })
          close()
        }}
        onPictogram={(url) => {
          set({ pictogramUrl: url })
          close()
        }}
      />
    </View>
  )
}
