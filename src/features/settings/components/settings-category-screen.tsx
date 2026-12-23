import { Redirect, useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import * as WebBrowser from 'expo-web-browser'
import { zodResolver } from '@hookform/resolvers/zod'
import { birthDateSchema, isoDay } from '@joutio/client/account'
import { useState } from 'react'
import { Controller, useForm, useFormState } from 'react-hook-form'
import { Linking } from 'react-native'
import {
  ArrowCounterClockwiseIcon,
  Button,
  CakeIcon,
  CheckCircleIcon,
  CrownSimpleIcon,
  DatabaseIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  FlagIcon,
  GlobeHemisphereWestIcon,
  InfoIcon,
  LifebuoyIcon,
  LightningIcon,
  ListGroup,
  ListRow,
  MobileSheet,
  PaletteIcon,
  ProhibitIcon,
  RadioGroup,
  RobotIcon,
  ShieldCheckIcon,
  SpeakerHighIcon,
  toast,
  TrashIcon,
  UserPlusIcon,
  useDeviceSettings,
  useThemeStore,
  VibrateIcon,
} from '@/design-system'
import {
  useBlockedPlayersScreen,
  useDisableNotificationCategory,
  useEnableNotificationCategory,
  useSettingsScreen,
  useUpdateBirthDate,
  useUpdateLanguage,
  type SettingsScreen,
} from '@joutio/client/account'
import { PushPermissionRow } from '@/features/notifications/components/push-permission-row'
import { useAutoTrain } from '@/features/play/hooks/use-play'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { config } from '@/lib/config'
import { appVersion } from '@/shared/utils/app-info'
import { BirthDatePicker, formatBirthDate } from '@/shared/components/birth-date-picker'
import { APPEARANCE, LANGUAGES } from '../lib/settings-options'
import { Group, openBlockedPlayers, SettingsFrame, useSettingsOrigin, type SettingsPage } from './settings-frame'
import { useT } from '@/lib/i18n'

type NotificationCategory = SettingsScreen['disabledNotificationCategories'][number]

const PAGES: readonly SettingsPage[] = ['account', 'privacy', 'notifications', 'game', 'display', 'help']
const SUPPORT = 'mailto:contact@joutio.com'

const openPage = (path: string) => () => void WebBrowser.openBrowserAsync(`${config.siteUrl}${path}`)

/** Une catégorie des Réglages (`reglages.md` § 1, Pages), retour « Réglages ». */
export function SettingsCategoryScreen() {
  const { page } = useLocalSearchParams<{ page: SettingsPage }>()
  const origin = useSettingsOrigin()
  // Page inconnue : retour à la racine des Réglages **de la même pile** (Accueil ou Profil).
  if (!PAGES.includes(page)) return <Redirect href={origin === 'home' ? '/home/settings' : '/profile/settings'} />
  switch (page) {
    case 'account':
      return <AccountPage />
    case 'privacy':
      return <PrivacyPage />
    case 'notifications':
      return <NotificationsPage />
    case 'game':
      return <GamePage />
    case 'display':
      return <DisplayPage />
    case 'help':
      return <HelpPage />
  }
}

/** Date de naissance, modifiable ici seulement (`editer-profil.md` § 5) : enregistrée à la validation. */
function BirthDateSheet({ open, value, onClose }: { open: boolean; value: string | null | undefined; onClose: () => void }) {
  const t = useT()
  const save = useUpdateBirthDate()
  const form = useForm({ resolver: zodResolver(birthDateSchema(isoDay(new Date()))), mode: 'onChange', defaultValues: { birthDate: value ?? '' } })
  const { isValid } = useFormState({ control: form.control })
  const dismiss = () => {
    form.reset({ birthDate: value ?? '' })
    onClose()
  }
  return (
    <MobileSheet
      open={open}
      onClose={dismiss}
      title={t('account.birthDate')}
      footer={
        <Button
          full
          disabled={!form.formState.isDirty || !isValid}
          loading={save.isPending}
          onPress={() =>
            void form.handleSubmit(({ birthDate }) =>
              save.mutate(
                { body: { birthDate } },
                {
                  onSuccess: () => {
                    toast.success(t('account.birthDateSaved'))
                    dismiss()
                  },
                  onError: () => toast.error(t('birth.error')),
                },
              ),
            )()
          }
        >
          {t('account.validate')}
        </Button>
      }
    >
      <Controller
        control={form.control}
        name="birthDate"
        render={({ field }) => <BirthDatePicker value={field.value || null} onChange={(next) => field.onChange(next ?? '')} />}
      />
    </MobileSheet>
  )
}

function AccountPage() {
  const t = useT()
  const data = useSettingsScreen().data
  const showPremium = usePremiumSheet((state) => state.show)
  const [birthOpen, setBirthOpen] = useState(false)
  return (
    <SettingsFrame title={t('settings.account')} overlay={<BirthDateSheet open={birthOpen} value={data?.birthDate} onClose={() => setBirthOpen(false)} />}>
      <Group title={t('onboarding.code.back')}>
        <ListRow icon={EnvelopeSimpleIcon} label="E-mail" value={data?.email} control="value" last />
      </Group>
      <Group footer={t('account.birthDateFooter')}>
        <ListRow
          icon={CakeIcon}
          label={t('account.birthDate')}
          value={formatBirthDate(data?.birthDate)}
          control="chevron"
          onPress={() => setBirthOpen(true)}
          last
        />
      </Group>
      <Group>
        <ListRow
          icon={CrownSimpleIcon}
          label={t('pending.premium')}
          value={data?.premium != null ? t('settings.premiumActive') : t('settings.premiumSoon')}
          control="chevron"
          onPress={() => showPremium()}
          last
        />
      </Group>
      <Group>
        <ListRow icon={TrashIcon} label={t('settings.deleteAccount')} control="none" destructive onPress={() => router.push('/delete-account')} last />
      </Group>
    </SettingsFrame>
  )
}

function PrivacyPage() {
  const t = useT()
  const origin = useSettingsOrigin()
  // Le nombre de bloqués : le total de la première page.
  const blocked = useBlockedPlayersScreen().data?.pages[0]?.players.totalElements ?? 0
  return (
    <SettingsFrame title={t('settings.privacyCategory')}>
      <Group title={t('privacy.players')}>
        <ListRow
          icon={ProhibitIcon}
          label={t('privacy.blocked')}
          value={blocked > 0 ? String(blocked) : undefined}
          control="chevron"
          onPress={() => openBlockedPlayers(origin)}
          last
        />
      </Group>
      <Group title={t('privacy.data')}>
        <ListRow icon={ShieldCheckIcon} label={t('privacy.policy')} control="chevron" onPress={openPage('/privacy')} />
        <ListRow icon={DatabaseIcon} label={t('privacy.myData')} sub={t('privacy.myDataSub')} control="chevron" onPress={openPage('/data-deletion')} last />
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
  const row = (category: NotificationCategory) => ({
    control: 'toggle' as const,
    on: !disabled.includes(category),
    disabled: enable.isPending || disable.isPending,
    onToggle: (on: boolean) => (on ? enable : disable).mutate({ path: { category } }, { onError: () => toast.error(t('settings.preferenceError')) }),
  })
  return (
    <SettingsFrame title={t('home.notifications')}>
      <ListGroup surface="surface">
        <PushPermissionRow />
      </ListGroup>
      <Group title={t('notifications.when')}>
        <ListRow icon={LightningIcon} label={t('settings.notifyChallenges')} sub={t('settings.notifyChallengesText')} {...row('ROOM')} />
        <ListRow icon={ArrowCounterClockwiseIcon} label={t('settings.notifyRematches')} sub={t('settings.notifyRematchesText')} {...row('REMATCH')} />
        <ListRow icon={UserPlusIcon} label={t('settings.notifyFollowers')} sub={t('notifications.followersSub')} {...row('FOLLOW')} />
        <ListRow icon={FlagIcon} label={t('settings.notifyReports')} sub={t('notifications.reportsSub')} {...row('QUESTION')} last />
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
          sub={t('settings.answerDetailsSub')}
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
          sub={t('settings.autoTrainSub')}
          control="toggle"
          on={autoTrain.enabled}
          disabled={autoTrain.pending}
          onToggle={autoTrain.set}
          last
        />
      </Group>
    </SettingsFrame>
  )
}

function DisplayPage() {
  const t = useT()
  const data = useSettingsScreen().data
  const language = useUpdateLanguage()
  const appearance = useThemeStore((state) => state.preference)
  const setAppearance = useThemeStore((state) => state.setPreference)
  const [sheet, setSheet] = useState<'language' | 'appearance'>()
  return (
    <SettingsFrame
      title={t('settings.display')}
      overlay={
        <>
          <MobileSheet open={sheet === 'language'} onClose={() => setSheet(undefined)} title={t('settings.language')}>
            <ListGroup surface="surface">
              <RadioGroup label={t('settings.language')}>
                {LANGUAGES.map((option, index) => (
                  <ListRow
                    key={option.value}
                    label={option.label}
                    control="radio"
                    on={(data?.language ?? 'fr') === option.value}
                    disabled={language.isPending}
                    last={index === LANGUAGES.length - 1}
                    onToggle={() => {
                      if (option.value === (data?.language ?? 'fr')) setSheet(undefined)
                      else
                        language.mutate(
                          { body: { language: option.value } },
                          {
                            onSuccess: () => setSheet(undefined),
                            onError: () => toast.error(t('settings.saveError'), { description: t('home.errorText') }),
                          },
                        )
                    }}
                  />
                ))}
              </RadioGroup>
            </ListGroup>
          </MobileSheet>
          <MobileSheet open={sheet === 'appearance'} onClose={() => setSheet(undefined)} title={t('settings.appearance')}>
            <ListGroup surface="surface">
              <RadioGroup label={t('settings.appearance')}>
                {APPEARANCE().map((option, index) => (
                  <ListRow
                    key={option.value}
                    label={option.label}
                    control="radio"
                    on={appearance === option.value}
                    last={index === APPEARANCE().length - 1}
                    onToggle={() => {
                      setAppearance(option.value)
                      setSheet(undefined)
                    }}
                  />
                ))}
              </RadioGroup>
            </ListGroup>
          </MobileSheet>
        </>
      }
    >
      <Group>
        <ListRow
          icon={GlobeHemisphereWestIcon}
          label={t('settings.language')}
          value={LANGUAGES.find((option) => option.value === (data?.language ?? 'fr'))?.label}
          control="chevron"
          onPress={() => setSheet('language')}
        />
        <ListRow
          icon={PaletteIcon}
          label={t('settings.appearance')}
          value={APPEARANCE().find((option) => option.value === appearance)?.label}
          control="chevron"
          onPress={() => setSheet('appearance')}
          last
        />
      </Group>
    </SettingsFrame>
  )
}

function HelpPage() {
  const t = useT()
  return (
    <SettingsFrame title={t('settings.help')}>
      <Group>
        <ListRow icon={LifebuoyIcon} label={t('tooYoung.support')} control="chevron" onPress={() => void Linking.openURL(SUPPORT).catch(() => undefined)} />
        <ListRow icon={FileTextIcon} label={t('settings.terms')} control="chevron" onPress={openPage('/terms')} />
        <ListRow icon={ShieldCheckIcon} label={t('privacy.policy')} control="chevron" onPress={openPage('/privacy')} last />
      </Group>
      <Group>
        <ListRow icon={InfoIcon} label={t('help.version')} value={appVersion} control="value" last />
      </Group>
    </SettingsFrame>
  )
}
