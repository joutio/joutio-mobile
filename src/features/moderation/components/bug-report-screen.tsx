import { bugContext, bugPlatformLabel, bugState, useBugReportScreen, useCloseBugReport, type BugReportScreen as BugReport } from '@joutio/client/moderation'
import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Linking, useWindowDimensions, View } from 'react-native'
import {
  Avatar,
  BottomActions,
  Button,
  CheckCircleIcon,
  EmptyState,
  EnvelopeSimpleIcon,
  ListGroup,
  ListRow,
  Screen,
  SectionHeader,
  Skeleton,
  Text,
  toast,
  tokens,
  useTheme,
  WarningCircleIcon,
} from '@/design-system'
import { errorText, toastError } from '@/lib/errors'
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

/** La capture entière, jamais recadrée. */
function Screenshot({ url }: { url: string }) {
  const t = useT()
  const { width, height } = useWindowDimensions()
  const { radius } = useTheme()
  const [ratio, setRatio] = useState<number>()
  return (
    <Image
      source={url}
      accessibilityLabel={t('bugReport.screenshot')}
      contentFit="contain"
      onLoad={({ source }) => setRatio(source.width / source.height)}
      style={{ height: Math.min((width - 2 * tokens.space[5]) / (ratio ?? 1), height * 0.7), borderRadius: radius.md }}
    />
  )
}

function BugFile({ bug }: { bug: BugReport }) {
  const t = useT()
  const { colors, radius } = useTheme()
  const { description, screenshotUrl, reporter, email } = bug
  const context = bugContext(bug)
  return (
    <>
      <Section title={t('moderation.bugDescription')}>
        <View style={{ padding: tokens.space[5], borderRadius: radius.lg, backgroundColor: colors.surface }}>
          <Text>{description}</Text>
        </View>
      </Section>
      {screenshotUrl && (
        <Section title={t('bugReport.screenshot')}>
          <Screenshot url={screenshotUrl} />
        </Section>
      )}
      {(reporter ?? email) && (
        <Section title={t('moderation.noticeBy')}>
          <ListGroup surface="surface">
            {reporter && (
              <ListRow
                leading={<Avatar name={reporter.pseudonym} src={playerAvatar(reporter)} size="sm" decorative />}
                label={reporter.pseudonym}
                sub={t('moderation.seeProfile')}
                control="chevron"
                onPress={() => router.push({ pathname: '/moderation/player/[id]', params: { id: reporter.playerId } })}
                last={!email}
              />
            )}
            {email && (
              <ListRow
                icon={EnvelopeSimpleIcon}
                label={t('moderation.noticeReply')}
                sub={email}
                control="chevron"
                onPress={() => void Linking.openURL(`mailto:${encodeURIComponent(email)}`).catch(() => undefined)}
                last
              />
            )}
          </ListGroup>
        </Section>
      )}
      <Section title={t('moderation.bugContext')}>
        <ListGroup surface="surface">
          {context.map(({ label, value }, index) => (
            <ListRow key={label} label={t(label)} sub={value} control="none" last={index === context.length - 1} />
          ))}
        </ListGroup>
      </Section>
    </>
  )
}

/** Un bug signalé (`moderation.md` § 9) : ce qui ne va pas, la capture, qui l'a signalé, et de quoi le reproduire. */
export function BugReportScreen() {
  const t = useT()
  const language = useLanguage()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, isError, error, isRefetching, refetch } = useBugReportScreen(id)
  const closing = useCloseBugReport()
  const close = () =>
    closing.mutate(
      { path: { id } },
      { onSuccess: () => toast.success(t('moderation.bugCloseDone')), onError: (failure) => toastError(failure, t('moderation.bugCloseError')) },
    )
  return (
    <Screen
      title={data ? bugPlatformLabel(data.platform, t) : t('moderation.bug')}
      subtitle={data && bugState(data, t, language)}
      back={t('moderation.bugs')}
      onBack={() => router.back()}
      onRefresh={() => refetch()}
      bottomBar={
        data?.actions.includes('CLOSE') ? (
          <BottomActions>
            <Button full size="L" icon={CheckCircleIcon} loading={closing.isPending} onPress={close}>
              {t('moderation.bugClose')}
            </Button>
          </BottomActions>
        ) : undefined
      }
      contentStyle={{ flexGrow: 1, gap: tokens.space[7], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}
    >
      {data ? (
        <BugFile bug={data} />
      ) : isError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('moderation.bugError')}
          description={errorText(error)}
          action={
            <Button loading={isRefetching} onPress={() => void refetch()}>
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
