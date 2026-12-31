import { useSessionScreen } from '@joutio/client/account'
import { countryFlag, countryName } from '@joutio/client/core/geo'
import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import {
  Avatar,
  AVATAR_SIZES,
  Badge,
  Button,
  CheckIcon,
  DotsThreeVerticalIcon,
  EmptyState,
  FlagIcon,
  HERO_HEIGHT,
  LightningIcon,
  ListGroup,
  MatchRow,
  Menu,
  OutcomeBar,
  BarButton,
  ParallaxScreen,
  Pill,
  ProhibitIcon,
  SectionHeader,
  ShieldCheckIcon,
  Skeleton,
  Stat,
  SwordIcon,
  Text,
  TitleRibbon,
  tokens,
  useTheme,
  WarningCircleIcon,
  ListRow,
} from '@/design-system'
import { presenceLine, usePlayerScreen } from '@joutio/client/player'
import { useSessionUserId } from '@/features/auth'
import { titleLabel } from '@/features/profile/lib/format'
import { dayLabel, formatNumber, tierLabel } from '@/features/topic/lib/format'
import { playerAvatar } from '@/shared/utils/avatar'
import { finishedMatches, matchOutcome, matchScore, openMatchResult } from '@/shared/utils/match'
import { tierOf } from '@/shared/utils/tier'
import { useBlockPlayer, useFollowPlayer } from '../hooks/use-social'
import { confirmUnfollow } from '../lib/confirm-unfollow'
import { BlockPlayerDialog } from './block-player-dialog'
import { ChallengePlayerSheet } from './challenge-player-sheet'
import { useLanguage, useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

const GUTTER = tokens.space[5]

/** Lab : fond uni (pas de bannière) et squelettes, `gap-6 pt-1`. */
function Loading() {
  const t = useT()
  return (
    <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[6], paddingHorizontal: GUTTER, paddingTop: tokens.space[2] }}>
      <Skeleton shape="row" />
      <Skeleton shape="card" style={{ height: 120 }} />
    </View>
  )
}

/**
 * Fiche joueur (`fiche-joueur.md`) : bannière, avatar, titre porté, rang/Elo, pays et présence ; Défier/Suivre ;
 * bilan et dernières parties, tous lus sur `PlayerScreen`. Les actions de la barre compacte prennent le relais une
 * fois l'intro repliée, comme dans le lab.
 */
export function PlayerProfileScreen() {
  const t = useT()
  const language = useLanguage()
  const params = useLocalSearchParams<{ id: string }>()
  const id = params.id ?? ''
  const { colors, radius } = useTheme()
  const screen = usePlayerScreen(id)
  const follow = useFollowPlayer(id)
  const [challengeOpen, setChallengeOpen] = useState(false)
  const [blockOpen, setBlockOpen] = useState(false)
  const data = screen.data
  const player = data?.player ?? null
  const me = useSessionUserId()
  const staff = useSessionScreen().data?.staff ?? false
  const isMe = player !== null && player.playerId === me
  const blocked = Boolean(data?.blocked)
  const blockMutation = useBlockPlayer({ playerId: id, pseudonym: player?.pseudonym ?? '' })

  const rating = data?.rating ?? null
  const tier = rating !== null ? tierOf(rating) : undefined
  const canAct = Boolean(player && !isMe && !player.suspended && !blocked)
  const latest = finishedMatches(data?.recentGames ?? [])
  const head = data?.headToHead
  const openHistory = () =>
    router.push({ pathname: '/social/history', params: { opponentId: id, opponentName: player?.pseudonym, backLabel: t('history.backPlayer') } })

  const seen = data ? presenceLine(data, t) : ''
  const played = (head?.played ?? 0) > 0

  const toggleFollow = () => {
    if (!data || !player || follow.isPending) return
    if (!data.following) return follow.mutate(true)
    confirmUnfollow(player.pseudonym, () => follow.mutate(false))
  }

  const block = () => blockMutation.mutate(true)
  const unblock = () => blockMutation.mutate(false)

  return (
    <>
      <ParallaxScreen
        heroHeight={HERO_HEIGHT + AVATAR_SIZES.xxl - AVATAR_SIZES.xl}
        image={data?.bannerUrl ?? undefined}
        title={player?.pseudonym ?? t('history.backPlayer')}
        premium={player?.premium === true}
        eyebrow={player ? <Avatar name={player.pseudonym} src={playerAvatar(player)} tier={tier} size="xxl" /> : undefined}
        centered
        onBack={() => router.back()}
        onRefresh={() => screen.refetch()}
        actions={
          player && !isMe ? (
            <>
              {staff && (
                <BarButton
                  icon={ShieldCheckIcon}
                  label={t('moderation.openFile')}
                  onPress={() => router.push({ pathname: '/moderation/players/[userId]', params: { userId: id, from: 'player' } })}
                />
              )}
              <Menu
                items={[
                  {
                    label: t('player.report'),
                    icon: FlagIcon,
                    onPress: () =>
                      router.push({
                        pathname: '/report/player/[playerId]',
                        params: { playerId: player.playerId, name: player.pseudonym, subtitle: t('mobile.social.playerCard'), canBlock: blocked ? '' : '1' },
                      }),
                  },
                  ...(blocked ? [] : [{ label: t('player.block'), icon: ProhibitIcon, destructive: true, onPress: () => setBlockOpen(true) }]),
                ]}
              >
                {(open) => <BarButton icon={DotsThreeVerticalIcon} label={t('player.more')} onPress={open} />}
              </Menu>
            </>
          ) : undefined
        }
        intro={
          data && player ? (
            <View style={{ gap: tokens.space[5] }}>
              {data.bio && !player.suspended && !blocked && (
                <Text color="muted" align="center">
                  {data.bio}
                </Text>
              )}
              <View style={{ alignItems: 'center', gap: tokens.space[3] }}>
                {data.equippedTitle && (
                  <ScrollView
                    horizontal
                    nestedScrollEnabled
                    directionalLockEnabled
                    scrollsToTop={false}
                    style={{ alignSelf: 'stretch', flexGrow: 0 }}
                    contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}
                  >
                    <TitleRibbon tier={data.equippedTitle.tier} text={titleLabel(data.equippedTitle, language)} width="auto" />
                  </ScrollView>
                )}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: tokens.space[3] }}>
                  {tier && rating !== null && (
                    <Badge variant="tier" tier={tier}>
                      {t('common.dotPair', { a: tierLabel(tier), b: formatNumber(rating) })}
                    </Badge>
                  )}
                  {data.country && <Pill>{`${countryFlag(data.country)} ${countryName(data.country, language)}`}</Pill>}
                  {player.suspended && <Pill tone="suspended">{t('onboarding.ended.suspendedTitle')}</Pill>}
                  {blocked && <Pill tone="wrong">{t('player.blockedBadge')}</Pill>}
                </View>
                {!player.suspended && !blocked && (
                  <Text variant="caption" color="muted">
                    {seen}
                  </Text>
                )}
              </View>
              {blocked && !isMe && (
                <Button full variant="gray" tone="neutral" loading={blockMutation.isPending} onPress={unblock}>
                  {t('player.unblock')}
                </Button>
              )}
              {canAct && (
                // 65 / 35 : le défi est l'action principale, comme « Lancer un duel » sur la Fiche sujet.
                <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
                  <Button
                    full
                    style={{ flex: 65 }}
                    icon={LightningIcon}
                    variant="filled"
                    tone="accent"
                    disabled={follow.isPending}
                    onPress={() => setChallengeOpen(true)}
                  >
                    {t('player.challenge')}
                  </Button>
                  <Button
                    full
                    style={{ flex: 35 }}
                    icon={data.following ? CheckIcon : undefined}
                    variant={data.following ? 'gray' : 'tinted'}
                    tone={data.following ? 'neutral' : 'accent'}
                    accessibilityState={{ selected: data.following }}
                    loading={follow.isPending}
                    onPress={toggleFollow}
                  >
                    {data.following ? t('topic.followed') : t('topic.follow')}
                  </Button>
                </View>
              )}
            </View>
          ) : undefined
        }
      >
        {screen.isPending ? (
          <Loading />
        ) : screen.isError || !data || !player ? (
          <View style={{ paddingHorizontal: GUTTER }}>
            <EmptyState
              icon={WarningCircleIcon}
              title={t('player.error')}
              description={errorText(screen.error)}
              action={
                <Button loading={screen.isRefetching} onPress={() => void screen.refetch()}>
                  {t('callback.retry')}
                </Button>
              }
            />
          </View>
        ) : (
          <View style={{ gap: tokens.space[6], paddingHorizontal: GUTTER, paddingTop: tokens.space[4], paddingBottom: tokens.space[8] }}>
            <View style={{ gap: tokens.space[3] }}>
              <SectionHeader title={t('player.headToHead', { name: player.pseudonym })} />
              {head && played ? (
                <>
                  <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
                    <Stat label={t('profile.wins')} value={String(head.wins)} tone="up" compact />
                    <Stat label={t('profile.draw')} value={String(head.draws)} compact />
                    <Stat label={t('profile.losses')} value={String(head.losses)} tone="down" compact />
                  </View>
                  <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: tokens.space[4] }}>
                    <OutcomeBar wins={head.wins} draws={head.draws} losses={head.losses} />
                  </View>
                </>
              ) : (
                <EmptyState icon={SwordIcon} title={t('history.emptyPlayer')} description={t('player.noDuelText', { name: player.pseudonym })} />
              )}
            </View>
            {played && (
              <View style={{ gap: tokens.space[3] }}>
                <SectionHeader
                  title={t('topic.lastGames')}
                  action={
                    <Button variant="plain" size="S" onPress={openHistory}>
                      {t('home.seeAll')}
                    </Button>
                  }
                />
                {latest.length === 0 ? (
                  <EmptyState icon={SwordIcon} title={t('history.empty')} description={t('mobile.social.noGameText')} />
                ) : (
                  <ListGroup surface="surface">
                    {latest.map((game, index) => (
                      <MatchRow
                        key={game.gameId}
                        topic={game.topic?.name ?? t('common.topicGone')}
                        category={game.topic?.category ?? 'GENERAL'}
                        pictogram={game.topic?.pictogramUrl ?? undefined}
                        image={game.topic?.bannerUrl ?? undefined}
                        sub={dayLabel(new Date(game.playedAt))}
                        outcome={matchOutcome(game) ?? 'draw'}
                        score={matchScore(game)}
                        bot={game.opponentType === 'BOT'}
                        last={index === latest.length - 1}
                        onPress={() => openMatchResult(game.gameId)}
                      />
                    ))}
                  </ListGroup>
                )}
                {latest.length > 0 && (
                  <ListGroup surface="surface">
                    <ListRow label={t('home.seeAll')} last onPress={openHistory} />
                  </ListGroup>
                )}
              </View>
            )}
          </View>
        )}
      </ParallaxScreen>
      <ChallengePlayerSheet player={challengeOpen ? player : null} onClose={() => setChallengeOpen(false)} />
      {player && <BlockPlayerDialog open={blockOpen} name={player.pseudonym} onClose={() => setBlockOpen(false)} onConfirm={block} />}
    </>
  )
}
