import {
  noticeAddress,
  noticeCategoryLabel,
  noticeDecisionLabel,
  noticeLink,
  noticeReceived,
  notifierQualityLabel,
  staffDay,
  useContentNoticeScreen,
  type ContentNoticeScreen as ContentNotice,
} from '@joutio/client/moderation'
import { useLocalSearchParams } from 'expo-router'
import type { ReactNode } from 'react'
import { Linking, View } from 'react-native'
import {
  ArrowSquareOutIcon,
  Avatar,
  Button,
  EmptyState,
  EnvelopeSimpleIcon,
  GavelIcon,
  LinkSimpleIcon,
  ListGroup,
  ListRow,
  Pill,
  Screen,
  SectionHeader,
  Skeleton,
  Text,
  tokens,
  TopicRow,
  UserIcon,
  useTheme,
  WarningCircleIcon,
} from '@/design-system'
import { errorText } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: tokens.space[4] }}>
      <SectionHeader title={title} />
      {children}
    </View>
  )
}

/** Un texte à lire, sur la surface des listes voisines. */
function Card({ children }: { children: ReactNode }) {
  const { colors, radius } = useTheme()
  return <View style={{ gap: tokens.space[4], padding: tokens.space[5], borderRadius: radius.lg, backgroundColor: colors.surface }}>{children}</View>
}

/** La décision prise, ou la ligne qui ouvre l'écran où la prendre. */
function Decision({ notice, topicId }: { notice: ContentNotice; topicId?: string }) {
  const t = useT()
  const language = useLanguage()
  const { noticeId, decision, decisionReason, decidedAt, actions } = notice
  if (!decision && !actions.includes('DECIDE')) return null
  return (
    <Section title={t('moderation.decision')}>
      {decision ? (
        <Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[3] }}>
            <Pill tone={decision === 'REJECTED' ? 'neutral' : 'wrong'}>{noticeDecisionLabel(decision, t)}</Pill>
            {decidedAt && (
              <Text variant="caption" color="muted">
                {staffDay(decidedAt, t, language)}
              </Text>
            )}
          </View>
          <Text>{decisionReason}</Text>
        </Card>
      ) : (
        <ListGroup surface="surface">
          <ListRow
            icon={GavelIcon}
            label={t('moderation.decide')}
            control="chevron"
            onPress={() => router.push({ pathname: '/moderation/notices/[id]/decision', params: { id: noticeId, ...(topicId && { topicId }) } })}
            last
          />
        </ListGroup>
      )}
    </Section>
  )
}

function NoticeFile({ notice, topicId }: { notice: ContentNotice; topicId?: string }) {
  const t = useT()
  const { topic, contentUrl, description, rightsEvidence, notifierName, notifierEmail, notifierQuality, reporter } = notice
  const link = noticeLink(contentUrl)
  return (
    <>
      <Decision notice={notice} topicId={topicId} />
      <Section title={t('moderation.noticeTarget')}>
        {/* Ouvert depuis Mon sujet, il ne se rappelle pas lui-même. */}
        {topic && topic.topicId !== topicId && (
          <ListGroup surface="surface">
            <TopicRow
              title={topic.name}
              category={topic.category}
              pictogram={topic.pictogramUrl ?? undefined}
              image={topic.bannerUrl ?? undefined}
              official={topic.official}
              sub={t('moderation.openTopic')}
              onPress={() => router.push({ pathname: '/workshop/[id]', params: { id: topic.topicId } })}
              last
            />
          </ListGroup>
        )}
        {!topic && (
          <ListGroup surface="surface">
            {link ? (
              <ListRow
                icon={ArrowSquareOutIcon}
                label={noticeAddress(link)}
                sub={t('moderation.opensBrowser')}
                control="chevron"
                onPress={() => void Linking.openURL(link).catch(() => undefined)}
                last
              />
            ) : (
              <ListRow icon={LinkSimpleIcon} label={contentUrl} control="none" last />
            )}
          </ListGroup>
        )}
        <Card>
          <Text>{description}</Text>
          {rightsEvidence && (
            <View style={{ gap: tokens.space[2] }}>
              <Text variant="caption" weight="600" color="muted">
                {t('moderation.noticeEvidence')}
              </Text>
              <Text variant="callout">{rightsEvidence}</Text>
            </View>
          )}
        </Card>
      </Section>
      <Section title={t('moderation.noticeBy')}>
        <ListGroup surface="surface">
          <ListRow icon={UserIcon} label={notifierName} sub={notifierQualityLabel(notifierQuality, t)} control="none" />
          <ListRow
            icon={EnvelopeSimpleIcon}
            label={t('moderation.noticeReply')}
            sub={notifierEmail}
            control="chevron"
            onPress={() => void Linking.openURL(`mailto:${encodeURIComponent(notifierEmail)}`).catch(() => undefined)}
            last={!reporter}
          />
          {reporter && (
            <ListRow
              leading={<Avatar name={reporter.pseudonym} src={playerAvatar(reporter)} size="sm" decorative />}
              label={t('moderation.seeProfile')}
              control="chevron"
              onPress={() => router.push({ pathname: '/moderation/player/[id]', params: { id: reporter.playerId } })}
              last
            />
          )}
        </ListGroup>
      </Section>
    </>
  )
}

/**
 * Un contenu signalé comme illicite (`moderation.md` § 6) : le motif en titre, la décision à prendre ou prise, ce qu'il vise, qui le
 * signale. Ouvert depuis Mon sujet, il garde son sujet (`topicId`).
 */
export function ContentNoticeScreen() {
  const t = useT()
  const language = useLanguage()
  const { id, topicId, from } = useLocalSearchParams<{ id: string; topicId?: string; from?: 'notifications' }>()
  const { data, isError, error, isRefetching, refetch } = useContentNoticeScreen(id)
  return (
    <Screen
      title={data ? noticeCategoryLabel(data.category, t) : t('moderation.notice')}
      subtitle={data && noticeReceived(data, t, language)}
      back={t(from === 'notifications' ? 'home.notifications' : topicId ? 'workshop.reports' : 'moderation.notices')}
      onBack={() => router.back()}
      onRefresh={() => refetch()}
      contentStyle={{ flexGrow: 1, gap: tokens.space[7], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {data ? (
        <NoticeFile notice={data} topicId={topicId} />
      ) : isError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('moderation.noticeError')}
          description={errorText(error)}
          action={
            <Button style={{ alignSelf: 'center' }} loading={isRefetching} onPress={() => void refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <View accessible accessibilityLabel={t('common.loading')} style={{ gap: tokens.space[6] }}>
          <Skeleton shape="card" />
          <Skeleton shape="card" />
        </View>
      )}
    </Screen>
  )
}
