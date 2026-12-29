import { useMarkTopicOfficial, useReopenTopic, useUnmarkTopicOfficial, type TopicAction } from '@joutio/client/workshop'
import { View } from 'react-native'
import { FlagIcon, ListGroup, ListRow, LockSimpleIcon, LockSimpleOpenIcon, SealCheckIcon, SectionHeader, showDialog, tokens } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useWorkshopCommand } from '../hooks/use-authoring'

/** Mon sujet, section Staff (`creation.md`) : signalements du sujet, badge Officiel, fermer ou rouvrir. Une ligne par action servie, rien sans elles. */
export function StaffSection({ topicId, actions, notices }: { topicId: string; actions: readonly TopicAction[]; /** Signalements du sujet qui attendent une décision. */ notices: number | null }) {
  const t = useT()
  const markOfficial = useMarkTopicOfficial()
  const unmarkOfficial = useUnmarkTopicOfficial()
  const reopenTopic = useReopenTopic()
  const mark = useWorkshopCommand({ success: 'workshop.markedOfficial', error: 'workshop.officialError' })
  const unmark = useWorkshopCommand({ success: 'workshop.unmarkedOfficial', error: 'workshop.officialError' })
  const reopen = useWorkshopCommand({ success: 'workshop.reopened', error: 'workshop.reopenError' })
  const path = { topicId }
  const official = actions.includes('UNMARK_OFFICIAL')
  const closed = actions.includes('REOPEN')
  if (!official && !actions.includes('MARK_OFFICIAL')) return null

  const confirmOfficial = () =>
    showDialog({
      icon: SealCheckIcon,
      title: t(official ? 'workshop.unmarkOfficialTitle' : 'workshop.markOfficialTitle'),
      message: t(official ? 'workshop.unmarkOfficialText' : 'workshop.markOfficialText'),
      actions: [
        {
          label: t(official ? 'workshop.unmarkOfficialConfirm' : 'workshop.markOfficial'),
          onPress: () => (official ? unmark.run(() => unmarkOfficial.mutateAsync({ path })) : mark.run(() => markOfficial.mutateAsync({ path }))),
        },
        { label: t('topic.cancel'), variant: 'plain' },
      ],
    })
  const confirmReopen = () =>
    showDialog({
      icon: LockSimpleOpenIcon,
      title: t('workshop.reopenTitle'),
      message: t('workshop.reopenText'),
      actions: [
        { label: t('workshop.reopenConfirm'), onPress: () => reopen.run(() => reopenTopic.mutateAsync({ path })) },
        { label: t('topic.cancel'), variant: 'plain' },
      ],
    })

  return (
    <View style={{ gap: tokens.space[3] }}>
      <SectionHeader title={t('workshop.staff')} />
      <ListGroup surface="surface">
        {notices !== null && (
          <ListRow
            icon={FlagIcon}
            label={t('workshop.topicReports')}
            control="chevron"
            reports={notices}
            onPress={() => router.push({ pathname: '/moderation/notices', params: { topicId } })}
          />
        )}
        <ListRow
          icon={SealCheckIcon}
          label={t(official ? 'workshop.unmarkOfficial' : 'workshop.markOfficial')}
          control="none"
          loading={mark.pending || unmark.pending}
          onPress={confirmOfficial}
        />
        {closed ? (
          <ListRow icon={LockSimpleOpenIcon} label={t('workshop.reopen')} control="none" loading={reopen.pending} onPress={confirmReopen} last />
        ) : (
          <ListRow
            icon={LockSimpleIcon}
            label={t('workshop.closeTopic')}
            control="chevron"
            destructive
            onPress={() => router.push({ pathname: '/workshop/[id]/closure', params: { id: topicId } })}
            last
          />
        )}
      </ListGroup>
    </View>
  )
}
