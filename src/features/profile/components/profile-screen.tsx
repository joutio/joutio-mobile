import { router } from '@/shared/navigation/router'
import { useCallback, useState } from 'react'
import { countryFlag, countryName } from '@joutio/client/core/geo'
import { ScrollView, View } from 'react-native'
import {
  Avatar,
  AVATAR_SIZES,
  HERO_HEIGHT,
  Badge,
  Button,
  CollapsibleTabsScreen,
  EmptyState,
  GearSixIcon,
  PencilSimpleIcon,
  ParallaxIconButton,
  Pill,
  ShareNetworkIcon,
  Skeleton,
  Stat,
  TabSkeleton,
  TitleRibbon,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { useMyAvatar } from '@/features/avatar/lib/avatar-preview'
import { useMe } from '@joutio/client/me'
import { ProfileNotificationButton } from '@/features/notifications/components/profile-notification-button'
import { useMyTitles } from '@/features/topic/hooks/use-topic'
import { formatNumber, tierLabel } from '@/features/topic/lib/format'
import { useShare } from '@/features/share'
import { tierOf } from '@/shared/utils/tier'
import type { BadgeFamilySummary } from '../lib/badges'
import { titleLabel } from '../lib/format'
import { BadgeFamilySheet, RanksSheet } from './profile-sheets'
import { BadgesTab, HistoryTab, StatsTab, TitlesTab } from './profile-tabs'
import { currentLanguage, useLanguage, useT } from '@/lib/i18n'
import { useSessionUserId } from '@/features/auth'

type Tab = 'stats' | 'badges' | 'titles' | 'history'

/**
 * Profil (`design/specs/screens/profil.md`) : bannière en parallaxe avec avatar et pseudonyme centrés, titre porté,
 * rang, pays et compteurs, puis onglets Statistiques, Badges, Titres et Historique. C'est un onglet : pas de retour.
 */
export function ProfileScreen() {
  const t = useT()
  const language = useLanguage()
  const me = useMe(useSessionUserId())
  const data = me.data
  const titles = useMyTitles()
  const avatar = useMyAvatar()
  const [ranksOpen, setRanksOpen] = useState(false)
  const [family, setFamily] = useState<BadgeFamilySummary>()
  const [familyOpen, setFamilyOpen] = useState(false)

  const openFamily = useCallback((next: BadgeFamilySummary) => {
    setFamily(next)
    setFamilyOpen(true)
  }, [])
  const openRanks = useCallback(() => setRanksOpen(true), [])
  const progression = data?.progression
  const rating = progression?.rating ?? 0
  const tier = progression ? tierOf(progression.rating) : undefined
  const worn = titles.data?.titles.find((title) => title.key === (titles.data?.equippedKey ?? data?.equippedTitle))
  const stats = data?.stats
  const name = data?.pseudonym ?? t('nav.profile')
  // Avant le `return` de l'erreur : le nombre de hooks ne doit pas dépendre du chargement (2026-11-14).
  const share = useShare()

  if (me.isError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: tokens.space[5] }}>
        <EmptyState
          icon={WarningCircleIcon}
          title={t('profile.error')}
          description={t('home.errorText')}
          action={
            <Button style={{ alignSelf: 'center' }} loading={me.isRefetching} onPress={() => void me.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      </View>
    )
  }

  const counters = [
    { label: t('topic.tabGames'), value: stats ? formatNumber(stats.played) : '—' },
    { label: t('topic.followers'), value: data ? formatNumber(data.followersCount) : '—' },
    { label: t('profile.following'), value: data ? formatNumber(data.followingCount) : '—' },
  ]

  return (
    <>
      <CollapsibleTabsScreen<Tab>
        heroHeight={HERO_HEIGHT + AVATAR_SIZES.xxl - AVATAR_SIZES.xl}
        back={false}
        centered
        image={data?.bannerUrl ?? undefined}
        title={name}
        premium={data?.premium === true}
        eyebrow={data ? <Avatar name={name} src={avatar} tier={tier} size="xxl" /> : undefined}
        right={
          <>
            <ProfileNotificationButton />
            <ParallaxIconButton icon={GearSixIcon} label={t('profile.settings')} onPress={() => router.push('/profile/settings')} />
          </>
        }
        intro={
          <View style={{ gap: tokens.space[5] }}>
            <View style={{ alignItems: 'center', gap: tokens.space[3] }}>
              {worn && (
                <ScrollView
                  horizontal
                  nestedScrollEnabled
                  directionalLockEnabled
                  scrollsToTop={false}
                  style={{ alignSelf: 'stretch', flexGrow: 0 }}
                  contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}
                >
                  <TitleRibbon tier={worn.tier} text={titleLabel(worn, language)} width="auto" />
                </ScrollView>
              )}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: tokens.space[3] }}>
                {!data ? (
                  <Skeleton shape="row" style={{ width: 160 }} />
                ) : tier ? (
                  <Badge variant="tier" tier={tier}>
                    {t('common.dotPair', { a: tierLabel(tier), b: formatNumber(rating) })}
                  </Badge>
                ) : null}
                {data?.country && <Pill>{`${countryFlag(data.country)} ${countryName(data.country, currentLanguage())}`}</Pill>}
              </View>
            </View>
            {/* Même gabarit que Défier / Suivre de la Fiche joueur : 65 / 35, avant les compteurs (`profil.md` § 1). */}
            <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
              <Button full style={{ flex: 65 }} icon={PencilSimpleIcon} variant="tinted" disabled={!data} onPress={() => router.push('/edit-profile')}>
                {t('profile.edit')}
              </Button>
              <Button
                full
                style={{ flex: 35 }}
                icon={ShareNetworkIcon}
                variant="gray"
                disabled={!data}
                onPress={() => data && share({ kind: 'profile', id: data.userId, message: t('share.profileText'), title: t('share.profileTitle') })}
              >
                {t('profile.share')}
              </Button>
            </View>
            <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
              {counters.map((counter) => (
                <Stat key={counter.label} {...counter} compact />
              ))}
            </View>
          </View>
        }
        tabsLabel={t('profile.tabs')}
        initialTab="stats"
        tabs={[
          {
            value: 'stats',
            label: t('profile.tabStats'),
            content: data ? <StatsTab onRanks={openRanks} /> : <TabSkeleton />,
          },
          {
            value: 'badges',
            label: t('profile.tabBadges'),
            content: <BadgesTab onOpen={openFamily} />,
          },
          {
            value: 'titles',
            label: t('workshop.titles'),
            content: <TitlesTab />,
          },
          {
            value: 'history',
            label: t('profile.tabHistory'),
            content: <HistoryTab />,
          },
        ]}
        // L'en-tête (profil, titre porté) ; les lectures des onglets visités passent par leur registre.
        onRefresh={() => Promise.all([me.refetch(), titles.refetch()])}
      />
      <RanksSheet open={ranksOpen} onClose={() => setRanksOpen(false)} name={name} avatar={avatar} tier={tier} />
      <BadgeFamilySheet open={familyOpen} family={family} onClose={() => setFamilyOpen(false)} />
    </>
  )
}
