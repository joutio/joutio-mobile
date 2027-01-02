import { router } from '@/shared/navigation/router'
import { useCallback, useMemo, useState } from 'react'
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
  BarButton,
  PencilSimpleIcon,
  Pill,
  ShareNetworkIcon,
  Skeleton,
  Stat,
  TabSkeleton,
  Text,
  TitleRibbon,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { useProfileScreen, useStreakScreen } from '@joutio/client/player'
import { useSessionScreen } from '@joutio/client/account'
import { GuestTab, useIsGuest } from '@/features/auth'
import { ModerationButton } from '@/features/moderation/components/moderation-button'
import { NotificationButton } from '@/features/notifications/components/notification-button'
import { formatNumber, tierLabel } from '@/features/topic/lib/format'
import { useShare } from '@/features/share'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'
import { useCollection } from '../hooks/use-collection'
import { badgesSummary, familiesOf, type BadgeFamilySummary } from '../lib/badges'
import { titleLabel } from '../lib/format'
import { ArticleSheet } from './article-sheet'
import { CollectionTab } from './collection-tab'
import { BadgeFamilySheet, RanksSheet } from './profile-sheets'
import { BadgesTab, GamesTab, StatsTab, TitlesTab } from './profile-tabs'
import { StreakTab } from './streak-tab'
import { currentLanguage, useLanguage, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

type Tab = 'games' | 'stats' | 'streak' | 'badges' | 'titles' | 'collection'

/**
 * Profil (`design/specs/screens/profil.md`) : bannière en parallaxe avec avatar et pseudonyme centrés, titre porté,
 * rang, pays et compteurs, puis onglets Parties, Statistiques, Série, Badges, Titres et Coffre, lus sur `ProfileScreen` sauf la Série et
 * le Coffre, qui ont leur écran. C'est un onglet : pas de retour.
 */
export function ProfileScreen() {
  return useIsGuest() ? <GuestTab tab="profile" /> : <PlayerProfile />
}

function PlayerProfile() {
  const t = useT()
  const language = useLanguage()
  const staff = useSessionScreen().data?.staff ?? false
  const screen = useProfileScreen()
  const activity = useStreakScreen()
  const collection = useCollection()
  const data = screen.data
  const player = data?.player ?? null
  const avatar = playerAvatar(player)
  const [ranksOpen, setRanksOpen] = useState(false)
  const [family, setFamily] = useState<BadgeFamilySummary>()
  const [familyOpen, setFamilyOpen] = useState(false)

  const badges = data?.badges
  const families = useMemo(() => (badges ? familiesOf(badges, t, language) : undefined), [badges, t, language])
  const openFamily = useCallback((next: BadgeFamilySummary) => {
    setFamily(next)
    setFamilyOpen(true)
  }, [])
  // Elo `null` avant le premier duel classé : ni rang ni badge.
  const rating = data?.rating ?? null
  const tier = rating !== null ? tierOf(rating) : undefined
  const worn = data?.equippedTitle ?? null
  const stats = data?.statistics
  const name = player?.pseudonym ?? t('nav.profile')
  // Avant le `return` de l'erreur : le nombre de hooks ne doit pas dépendre du chargement (2026-11-14).
  const share = useShare()

  if (screen.isError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: tokens.space[5] }}>
        <EmptyState
          icon={WarningCircleIcon}
          title={t('profile.error')}
          description={errorText(screen.error)}
          action={
            <Button loading={screen.isRefetching} onPress={() => void screen.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      </View>
    )
  }

  const counters = [
    { label: t('topic.tabGames'), value: data ? formatNumber(data.games) : '—' },
    { label: t('topic.followers'), value: data ? formatNumber(data.followers) : '—' },
    { label: t('profile.following'), value: data ? formatNumber(data.following) : '—' },
  ]

  return (
    <>
      <CollapsibleTabsScreen<Tab>
        heroHeight={HERO_HEIGHT + AVATAR_SIZES.xxl - AVATAR_SIZES.xl}
        back={false}
        centered
        image={data?.bannerUrl ?? undefined}
        title={name}
        premium={player?.premium === true}
        eyebrow={data ? <Avatar name={name} src={avatar} tier={tier} size="xxl" /> : undefined}
        actions={
          <>
            <NotificationButton />
            {staff && <ModerationButton />}
            <BarButton icon={GearSixIcon} label={t('profile.settings')} onPress={() => router.push('/profile/settings')} />
          </>
        }
        intro={
          <View style={{ gap: tokens.space[5] }}>
            {data?.bio && (
              <Text color="muted" align="center">
                {data.bio}
              </Text>
            )}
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
                ) : tier && rating !== null ? (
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
                disabled={!player}
                onPress={() => player && share({ kind: 'profile', id: player.playerId, message: t('share.profileText'), title: t('share.profileTitle') })}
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
        initialTab="games"
        tabs={[
          {
            value: 'games',
            label: t('profile.tabGames'),
            content: <GamesTab games={data?.recentGames} total={data?.totalGames ?? 0} />,
          },
          {
            value: 'stats',
            label: t('profile.tabStats'),
            content: stats ? (
              <StatsTab
                tier={tier}
                rating={rating ?? 0}
                wins={stats.wins}
                draws={stats.draws}
                losses={stats.losses}
                topics={stats.topics}
                onRanks={() => setRanksOpen(true)}
                onPlayed={() => router.push('/profile/played')}
              />
            ) : (
              <TabSkeleton />
            ),
          },
          {
            value: 'streak',
            label: t('profile.streak'),
            content: <StreakTab activity={activity} />,
          },
          {
            value: 'badges',
            label: t('profile.tabBadges'),
            content: <BadgesTab families={families} summary={badges ? badgesSummary(badges, t) : undefined} onOpen={openFamily} />,
          },
          {
            value: 'titles',
            label: t('workshop.titles'),
            content: <TitlesTab titles={data?.recentTitles} total={data?.totalTitles ?? 0} equipped={worn} onAll={() => router.push('/profile/titles')} />,
          },
          {
            value: 'collection',
            label: t('collection.tab'),
            content: <CollectionTab collection={collection} />,
          },
        ]}
        // Tout ce que la page affiche : les écrans du profil, de la série et du Coffre.
        onRefresh={() => Promise.all([screen.refetch(), activity.refetch(), collection.screen.refetch()])}
      />
      <RanksSheet open={ranksOpen} onClose={() => setRanksOpen(false)} name={name} avatar={avatar} tier={tier} />
      <BadgeFamilySheet open={familyOpen} family={family} onClose={() => setFamilyOpen(false)} />
      <ArticleSheet {...collection.sheet} />
    </>
  )
}
