import { router } from '@/shared/navigation/router'
import {
  BellIcon,
  CrownSimpleIcon,
  GameControllerIcon,
  GavelIcon,
  GlobeHemisphereWestIcon,
  LifebuoyIcon,
  ListGroup,
  ListRow,
  MobileSheet,
  Notice,
  PaletteIcon,
  PlayerRow,
  RadioGroup,
  ShieldCheckIcon,
  showDialog,
  SignOutIcon,
  SquaresFourIcon,
  UserCircleIcon,
  useThemeStore,
} from '@/design-system'
import { useLogout } from '@/features/auth'
import { useCatalogAccess } from '@/features/auth/hooks/use-catalog-access'
import { useSessionScreen, useUpdateLanguage } from '@joutio/client/account'
import { useModerationHomeScreen } from '@joutio/client/moderation'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { APPEARANCE, LANGUAGES } from '../lib/settings-options'
import { Group, openSettingsPage, SettingsFrame, type SettingsPage } from './settings-frame'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { playerAvatar } from '@/shared/utils/avatar'
import { useState } from 'react'

/** Pour le staff : l'entrée de Modération, et tout ce qui y attend. */
function ModerationRow() {
  const t = useT()
  const waiting = useModerationHomeScreen().data
  return <ListRow icon={GavelIcon} label={t('moderation.title')} control="chevron" reports={waiting && waiting.players + waiting.notices} onPress={() => router.push({ pathname: '/moderation', params: { from: 'settings' } })} last />
}

/**
 * Réglages (`reglages.md` § 1), ouverts par la roue dentée du Profil : le joueur, qui ouvre Éditer le profil ; Premium à
 * découvrir s'il ne l'a pas ; les catégories, une page chacune ; langue et apparence ; Modération (staff), Aide, Se déconnecter.
 */
export function SettingsScreen() {
  const t = useT()
  const catalogAccess = useCatalogAccess()
  const session = useSessionScreen().data
  const player = session?.player
  const saveLanguage = useUpdateLanguage()
  const preference = useThemeStore((state) => state.preference)
  const setPreference = useThemeStore((state) => state.setPreference)
  const [sheet, setSheet] = useState<'language' | 'appearance'>()
  const logout = useLogout()
  const showPremium = usePremiumSheet((state) => state.show)
  const open = (page: SettingsPage) => () => openSettingsPage(page)

  const confirmLogout = () =>
    showDialog({
      title: t('settings.logoutTitle'),
      message: t('settings.logoutText'),
      icon: SignOutIcon,
      actions: [
        { label: t('onboarding.ended.logout'), variant: 'tinted', tone: 'destructive', onPress: () => logout.mutateAsync() },
        { label: t('topic.cancel'), variant: 'plain', tone: 'neutral' },
      ],
    })

  return (
    <SettingsFrame
      title={t('profile.settings')}
      root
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
                    on={session?.language === option.value}
                    loading={saveLanguage.isPending && saveLanguage.variables?.body.language === option.value}
                    disabled={saveLanguage.isPending}
                    last={index === LANGUAGES.length - 1}
                    onToggle={() => {
                      if (option.value === session?.language) return setSheet(undefined)
                      saveLanguage.mutate(
                        { body: { language: option.value } },
                        { onSuccess: () => setSheet(undefined), onError: (error) => toastError(error, t('settings.saveError')) },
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
                {APPEARANCE().map((option, index, options) => (
                  <ListRow
                    key={option.value}
                    label={option.label}
                    control="radio"
                    on={preference === option.value}
                    last={index === options.length - 1}
                    onToggle={() => {
                      setPreference(option.value)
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
      {player && (
        <Group>
          <PlayerRow
            name={player.pseudonym}
            src={playerAvatar(player)}
            premium={player.premium}
            sub={t('settings.editProfile')}
            chevron
            onPress={() => router.push({ pathname: '/edit-profile', params: { from: 'settings' } })}
            last
          />
        </Group>
      )}
      {/* Abonné, Premium se gère dans Compte : l'encart ne sert qu'à le faire découvrir. */}
      {session && !session.premium && (
        <Notice
          tone="live"
          icon={CrownSimpleIcon}
          title={t('settings.premiumCard')}
          message={t('settings.premiumCardText')}
          action={{ label: t('settings.premiumDiscover'), onPress: () => showPremium() }}
        />
      )}
      <Group>
        <ListRow icon={UserCircleIcon} label={t('settings.account')} control="chevron" onPress={open('account')} />
        <ListRow icon={ShieldCheckIcon} label={t('settings.privacyCategory')} control="chevron" onPress={open('privacy')} />
        <ListRow icon={BellIcon} label={t('home.notifications')} control="chevron" onPress={open('notifications')} />
        <ListRow icon={GameControllerIcon} label={t('settings.game')} control="chevron" onPress={open('game')} last />
      </Group>
      <Group>
        <ListRow
          icon={GlobeHemisphereWestIcon}
          label={t('settings.language')}
          value={LANGUAGES.find(({ value }) => value === session?.language)?.label}
          control="chevron"
          onPress={() => setSheet('language')}
        />
        <ListRow
          icon={PaletteIcon}
          label={t('settings.appearance')}
          value={APPEARANCE().find(({ value }) => value === preference)?.label}
          control="chevron"
          onPress={() => setSheet('appearance')}
          last
        />
      </Group>
      {session?.staff && (
        <Group>
          <ModerationRow />
        </Group>
      )}
      <Group>
        <ListRow icon={LifebuoyIcon} label={t('settings.help')} control="chevron" onPress={open('help')} last />
      </Group>
      <Group>
        <ListRow icon={SignOutIcon} label={t('onboarding.ended.logout')} control="none" destructive onPress={confirmLogout} last />
      </Group>
      {catalogAccess && (
        <Group title="Dev">
          <ListRow icon={SquaresFourIcon} label={t('mobile.settings.catalog')} control="chevron" onPress={() => router.push('/catalog')} last />
        </Group>
      )}
    </SettingsFrame>
  )
}
