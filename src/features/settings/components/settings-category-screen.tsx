import { Redirect, useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import * as WebBrowser from 'expo-web-browser'
import { Linking } from 'react-native'
import {
  ArrowCounterClockwiseIcon,
  BugIcon,
  CakeIcon,
  ChatCircleIcon,
  CheckCircleIcon,
  CrownSimpleIcon,
  DatabaseIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  FlagIcon,
  HardDrivesIcon,
  InfoIcon,
  LifebuoyIcon,
  LightningIcon,
  LinkSimpleIcon,
  ListGroup,
  ListRow,
  PackageIcon,
  ProhibitIcon,
  RobotIcon,
  ShieldCheckIcon,
  showDialog,
  SpeakerHighIcon,
  TrashIcon,
  UserPlusIcon,
  useDeviceSettings,
  VibrateIcon,
} from '@/design-system'
import {
  linkedAccountNames,
  useDisableNotificationCategory,
  useEnableNotificationCategory,
  useRequestDeletionCode,
  useSettingsScreen,
  type NotificationCategory,
} from '@joutio/client/account'
import { PushPermissionRow } from '@/features/notifications/components/push-permission-row'
import { useAutoTrain } from '@/features/play/hooks/use-play'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { config } from '@/lib/config'
import { appVersion, clientVersion } from '@/shared/utils/app-info'
import { shortDate } from '../lib/settings-options'
import { Group, SettingsFrame, type SettingsPage } from './settings-frame'
import { useT } from '@/lib/i18n'
import { toastError } from '@/lib/errors'

const PAGES: readonly SettingsPage[] = ['account', 'privacy', 'notifications', 'game', 'help']
const SUPPORT = 'mailto:contacts@joutio.com'

const openPage = (path: string) => () => void WebBrowser.openBrowserAsync(`${config.siteUrl}${path}`)

/** Une catégorie des Réglages (`reglages.md` § 1, Pages), retour « Réglages ». */
export function SettingsCategoryScreen() {
  const { page } = useLocalSearchParams<{ page: SettingsPage }>()
  if (!PAGES.includes(page)) return <Redirect href="/profile/settings" />
  switch (page) {
    case 'account':
      return <AccountPage />
    case 'privacy':
      return <PrivacyPage />
    case 'notifications':
      return <NotificationsPage />
    case 'game':
      return <GamePage />
    case 'help':
      return <HelpPage />
  }
}

function AccountPage() {
  const t = useT()
  const data = useSettingsScreen().data
  const linked = linkedAccountNames(data?.linkedSocialAccounts ?? [])
  const showPremium = usePremiumSheet((state) => state.show)
  const requestCode = useRequestDeletionCode()

  // Le code part à la confirmation, puis l'écran de suppression s'ouvre (`reglages.md` § 3).
  const confirmDeletion = () =>
    showDialog({
      title: t('deletion.confirmTitle'),
      message: t('deletion.confirmText', { email: data?.email ?? t('settings.yourAddress') }),
      icon: TrashIcon,
      tone: 'danger',
      actions: [
        {
          label: t('deletion.sendCode'),
          variant: 'filled',
          tone: 'destructive',
          onPress: () => requestCode.mutateAsync(undefined, { onError: (error) => toastError(error) }).then(() => router.push('/delete-account')),
        },
        { label: t('topic.cancel'), variant: 'plain', tone: 'neutral' },
      ],
    })

  return (
    <SettingsFrame title={t('settings.account')}>
      <Group>
        <ListRow icon={EnvelopeSimpleIcon} label={t('account.email')} value={data?.email} control="value" />
        {!!linked && <ListRow icon={LinkSimpleIcon} label={t('settings.linkedAccounts')} value={linked} control="value" />}
        <ListRow
          icon={CakeIcon}
          label={t('account.birthDate')}
          value={data && (data.birthDate ? shortDate(`${data.birthDate}T12:00:00`) : t('account.birthDateEmpty'))}
          control="chevron"
          onPress={() => router.push('/birth-date')}
          last={!data?.premium}
        />
        {/* Abonné, Premium se gère ici ; sinon, l'encart de la racine le fait découvrir. */}
        {data?.premium && (
          <ListRow
            icon={CrownSimpleIcon}
            label={t('premium.title')}
            value={data.premium.until ? t('settings.premiumUntil', { date: shortDate(data.premium.until) }) : undefined}
            control="chevron"
            onPress={() => showPremium()}
            last
          />
        )}
      </Group>
      <Group>
        <ListRow icon={TrashIcon} label={t('settings.deleteAccount')} control="none" destructive onPress={confirmDeletion} last />
      </Group>
    </SettingsFrame>
  )
}

function PrivacyPage() {
  const t = useT()
  return (
    <SettingsFrame title={t('settings.privacyCategory')}>
      <Group title={t('privacy.players')}>
        <ListRow icon={ProhibitIcon} label={t('privacy.blocked')} control="chevron" onPress={() => router.push('/profile/settings/blocked')} last />
      </Group>
      <Group title={t('privacy.data')}>
        <ListRow icon={ShieldCheckIcon} label={t('privacy.policy')} control="chevron" onPress={openPage('/privacy')} />
        <ListRow icon={DatabaseIcon} label={t('privacy.myData')} control="chevron" onPress={openPage('/data-deletion')} last />
      </Group>
    </SettingsFrame>
  )
}

function NotificationsPage() {
  const t = useT()
  const disabled = useSettingsScreen().data?.disabledNotificationCategories ?? []
  const enable = useEnableNotificationCategory()
  const disable = useDisableNotificationCategory()
  // Préférences serveur, activées par défaut (`reglages.md` § 5), communes à tous les appareils.
  const sending = (category: NotificationCategory) => [enable, disable].some((action) => action.isPending && action.variables?.path.category === category)
  const row = (category: NotificationCategory) => ({
    control: 'toggle' as const,
    on: !disabled.includes(category),
    loading: sending(category),
    disabled: enable.isPending || disable.isPending,
    onToggle: (on: boolean) => (on ? enable : disable).mutate({ path: { category } }, { onError: (error) => toastError(error, t('settings.preferenceError')) }),
  })
  return (
    <SettingsFrame title={t('home.notifications')}>
      <ListGroup surface="surface">
        <PushPermissionRow />
      </ListGroup>
      <Group title={t('notifications.when')}>
        <ListRow icon={LightningIcon} label={t('settings.notifyChallenges')} {...row('ROOM')} />
        <ListRow icon={ArrowCounterClockwiseIcon} label={t('settings.notifyRematches')} {...row('REMATCH')} />
        <ListRow icon={ChatCircleIcon} label={t('settings.notifyMessages')} {...row('MESSAGE')} />
        <ListRow icon={UserPlusIcon} label={t('settings.notifyFollowers')} {...row('FOLLOW')} />
        <ListRow icon={FlagIcon} label={t('settings.notifyReports')} {...row('QUESTION')} last />
      </Group>
    </SettingsFrame>
  )
}

function GamePage() {
  const t = useT()
  const device = useDeviceSettings()
  const autoTrain = useAutoTrain()
  return (
    <SettingsFrame title={t('settings.game')}>
      <Group title={t('pending.duel')}>
        <ListRow icon={SpeakerHighIcon} label={t('settings.sound')} control="toggle" on={device.sounds} onToggle={(sounds) => device.set({ sounds })} />
        <ListRow icon={VibrateIcon} label={t('mobile.settings.haptics')} control="toggle" on={device.haptics} onToggle={(haptics) => device.set({ haptics })} />
        <ListRow
          icon={CheckCircleIcon}
          label={t('settings.answerDetails')}
          control="toggle"
          on={device.answerDetails}
          onToggle={(answerDetails) => device.set({ answerDetails })}
          last
        />
      </Group>
      <Group title={t('game.matchmaking')}>
        <ListRow
          icon={RobotIcon}
          label={t('settings.autoTrain')}
          control="toggle"
          on={autoTrain.enabled}
          loading={autoTrain.pending}
          onToggle={autoTrain.set}
          last
        />
      </Group>
    </SettingsFrame>
  )
}

function HelpPage() {
  const t = useT()
  const server = useSettingsScreen().data?.serverVersion
  return (
    <SettingsFrame title={t('settings.help')}>
      <Group>
        <ListRow icon={BugIcon} label={t('help.reportBug')} control="chevron" onPress={() => router.push('/report/bug')} />
        <ListRow icon={LifebuoyIcon} label={t('help.support')} control="chevron" onPress={() => void Linking.openURL(SUPPORT).catch(() => undefined)} />
        <ListRow icon={FileTextIcon} label={t('settings.terms')} control="chevron" onPress={openPage('/terms')} />
        <ListRow icon={ShieldCheckIcon} label={t('privacy.policy')} control="chevron" onPress={openPage('/privacy')} last />
      </Group>
      <Group title={t('help.versions')}>
        <ListRow icon={InfoIcon} label={t('help.appVersion')} value={appVersion} control="value" />
        <ListRow icon={PackageIcon} label={t('help.clientVersion')} value={clientVersion} control="value" />
        <ListRow icon={HardDrivesIcon} label={t('help.serverVersion')} value={server} control="value" last />
      </Group>
    </SettingsFrame>
  )
}
