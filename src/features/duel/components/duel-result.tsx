import { errorText } from '@/lib/errors'
import { isBonusRound, ROUNDS, useResultPresence, useResultScreen, type ResultScreen, type ReviewRound } from '@joutio/client/game'
import { playerName } from '@joutio/client/player'
import { useEffect, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Button,
  EmptyState,
  FlagIcon,
  GiftIcon,
  BarButton,
  IconButton,
  LightningIcon,
  Notice,
  SmileyIcon,
  ResultHeader,
  ResultProgress,
  SplashLogo,
  SwipeHint,
  TOP_BAR_HEIGHT,
  tokens,
  TopBannerFrame,
  useScreenTopInset,
  WithoutTopBanner,
  useTheme,
  TrophyIcon,
  UserCircleIcon,
  WarningCircleIcon,
  XIcon,
  type MatchOutcome,
  type RoundResult,
  type TierCode,
} from '@/design-system'
import { useAskAccount, useIsGuest } from '@/features/auth'
import { useChat } from '@/features/chat'
import { useOpenPlayer } from '@/features/me'
import { useStartMatchmaking, useStartTraining, useBotDifficulty } from '@/features/play/hooks/use-play'
import { tierLabel } from '@/features/topic/lib/format'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { botTier, rankOf, tierOf } from '@/shared/utils/tier'
import { useRematchRequest } from '../hooks/use-rematch-request'
import { DuelReview } from './duel-review'
import { ResultPages } from './result-pages'
import { unlocksOf } from '../lib/unlocks'

/**
 * Hauteur des pages sous laquelle le résultat passe en compact (`resultat.md` § 4 bis) : l'iPhone Duo plié et les petits
 * téléphones (360 × 780) y passent, les téléphones de référence non.
 */
const COMPACT_RESULT_HEIGHT = 690

/** Sous cette hauteur (iPhone Duo plié), Interagir devient une icône à gauche de Revanche. */
const SHORT_RESULT_HEIGHT = 600
/** Largeur de la rangée d'actions qui loge cette icône ; plus étroite, Message mène aux mêmes emotes. */
const ICON_ROW_WIDTH = 420

const SECONDARY = { variant: 'gray', tone: 'neutral' } as const

/** Pastilles des manches d'un joueur, d'après la revue (manches closes). */
function streakOf(rounds: readonly ReviewRound[], side: 'myAnswer' | 'opponentAnswer'): RoundResult[] {
  return Array.from({ length: ROUNDS }, (_, index) => {
    const round = rounds.find((item) => item.round === index + 1)
    if (!round) return 'unplayed'
    const bonus = isBonusRound(index)
    const correct = round[side]?.correct === true
    return bonus ? (correct ? 'bonusCorrect' : 'bonusWrong') : correct ? 'correct' : 'wrong'
  })
}

interface DuelResultProps {
  gameId: string
  /** Faux pour une partie consultée depuis l'historique : les déblocages ne s'ouvrent pas d'eux-mêmes. */
  celebrate?: boolean
}

/**
 * Résultat d'un duel (`resultat.md`) : la page des récompenses s'ouvre sur le résultat (série, rang, titres, badges) ;
 * résultat classé (issue, Elo, maîtrise, revanche, nouvel adversaire, détails) ou d'entraînement. L'écran vient du serveur
 * (`useResultScreen`), relu à chaque part comptée de la récompense.
 */
export function DuelResult({ gameId, celebrate = true }: DuelResultProps) {
  const t = useT()
  const { colors } = useTheme()
  const result = useResultScreen(gameId)
  useResultPresence(gameId)
  // Une partie pas encore close côté lecture (`IN_PROGRESS`) se relit sur le signal de la partie.
  if (result.data && result.data.outcome !== 'IN_PROGRESS')
    return (
      <WithoutTopBanner kind="connection">
        <DuelResultContent gameId={gameId} data={result.data} celebrate={celebrate} />
      </WithoutTopBanner>
    )
  if (result.isError)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: tokens.space[5], justifyContent: 'center' }}>
        <EmptyState
          icon={WarningCircleIcon}
          title={t('result.loadError')}
          description={errorText(result.error)}
          action={
            <View style={{ gap: tokens.space[3], alignSelf: 'stretch' }}>
              <Button loading={result.isRefetching} onPress={() => void result.refetch()}>
                {t('callback.retry')}
              </Button>
              <Button variant="plain" tone="neutral" onPress={() => router.back()}>
                {t('play.close')}
              </Button>
            </View>
          }
        />
      </View>
    )
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <SplashLogo variant="loading" />
    </View>
  )
}

function DuelResultContent({ gameId, data, celebrate }: { gameId: string; data: ResultScreen; celebrate: boolean }) {
  const t = useT()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const screenTop = useScreenTopInset()
  const openPlayer = useOpenPlayer()
  const guest = useIsGuest()
  const ask = useAskAccount()
  const training = useStartTraining({ replace: true })
  const matchmaking = useStartMatchmaking({ replace: true })
  const difficulty = useBotDifficulty((state) => state.difficulty)
  // Deux pages verticales fixes (résultat, Détails du duel), hauteur mesurée sous la barre.
  const [pageHeight, setPageHeight] = useState(0)
  // Zone des pages trop courte : résultat compact (`resultat.md` § 4 bis).
  const compact = pageHeight > 0 && pageHeight < COMPACT_RESULT_HEIGHT
  const [page, setPage] = useState(0)

  const { topic, me, opponent } = data
  const topicName = topic.name
  const myId = me.player.playerId
  const opponentId = opponent?.player.playerId ?? null
  const bot = data.botDifficulty !== null
  const cancelled = data.outcome === 'CANCELLED'
  // Une partie annulée n'a rien à revoir : Détails du duel le dit.
  const reviewRounds = cancelled ? [] : data.rounds
  const myName = playerName(me.player, t)
  const opponentName = bot ? t('topic.bot') : opponent ? playerName(opponent.player, t) : t('topic.opponent')
  const myScore = data.myScore
  const theirScore = data.opponentScore
  const outcome: MatchOutcome = data.forfeiterId === myId ? 'forfeit' : data.outcome === 'WIN' ? 'win' : data.outcome === 'LOSS' ? 'loss' : 'draw'
  const rematch = useRematchRequest({ opponentId, topicId: topic.topicId, gameId })
  const myAvatar = playerAvatar(me.player)
  // Elo du bilan de la partie, à défaut l'Elo courant (le serveur choisit) ; le cadre de rang s'en déduit.
  const rating = data.elo?.rating ?? me.rating ?? 0
  const myTier = data.elo || me.rating !== null ? tierOf(rating) : undefined
  const opponentRating = data.elo?.opponentRated ? data.elo.opponentRating : null
  const ratedTier = opponentRating === null ? undefined : tierOf(opponentRating)
  // Le robot n'a pas d'Elo : son cadre suit sa difficulté.
  const opponentTier = data.botDifficulty ? botTier(data.botDifficulty) : ratedTier
  // Récompenses de la partie : leur écran s'ouvre de lui-même à la fin du duel, puis par le bouton de la barre.
  const rewards = unlocksOf(data).length
  const openRewards = () => router.push({ pathname: '/result/[gameId]/rewards', params: { gameId } })
  const opened = useRef(false)
  useEffect(() => {
    if (!celebrate || opened.current || rewards === 0) return
    opened.current = true
    router.push({ pathname: '/result/[gameId]/rewards', params: { gameId } })
  }, [celebrate, rewards, gameId])
  const mastery = data.mastery

  // ─── Résultat ───
  const chat = useChat({
    place: { gameId },
    chat: data.chat,
    playerId: myId,
    names: { me: myName, opponent: opponentName },
    onOpen: () => router.push({ pathname: '/result/[gameId]/chat', params: { gameId } }),
  })
  const { width } = useWindowDimensions()
  const short = pageHeight > 0 && pageHeight < SHORT_RESULT_HEIGHT
  const iconRow = width - 2 * tokens.space[5] >= ICON_ROW_WIDTH
  const pendingGains = data.gains === null
  const { tier, floor, next } = rankOf(rating)
  // Secondaire pour un invité, dont la première action est de garder son score.
  const again = bot ? (
    <Button
      full
      icon={LightningIcon}
      {...(guest && SECONDARY)}
      loading={training.isPending}
      disabled={matchmaking.isPending}
      onPress={() => training.mutate({ topicId: topic.topicId, difficulty })}
    >
      {t('result.replay')}
    </Button>
  ) : (
    <Button full icon={LightningIcon} {...(guest && SECONDARY)} loading={rematch.sending} disabled={rematch.state !== 'idle' || !opponentId} onPress={rematch.send}>
      {rematch.state === 'pending' && rematch.countdown
        ? t('result.rematchWaiting', { countdown: rematch.countdown })
        : rematch.state === 'refused'
          ? t('result.rematchRefused')
          : t('result.rematch')}
    </Button>
  )

  return (
    <>
      <TopBannerFrame style={{ backgroundColor: colors.bg }}>
        <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: screenTop }}>
          <View
            style={{ height: TOP_BAR_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: tokens.space[4] }}
          >
            <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
              {!bot && !cancelled && (
                <>
                  {chat?.button}
                  {opponentId && (
                    <BarButton
                      icon={FlagIcon}
                      label={t('result.reportPlayer', { name: opponentName })}
                      onPress={() =>
                        router.push({
                          pathname: '/report/player/[playerId]',
                          params: {
                            playerId: opponentId,
                            name: opponentName,
                            gameId,
                            subtitle: t('result.reportContext', { topic: topicName }),
                            canBlock: guest || opponent?.player.guest ? '' : '1',
                          },
                        })
                      }
                    />
                  )}
                </>
              )}
              {rewards > 0 && <BarButton icon={GiftIcon} label={t('result.rewards')} onPress={openRewards} />}
            </View>
            <BarButton icon={XIcon} label={t('result.quit')} onPress={() => router.back()} />
          </View>
          <View style={{ flex: 1 }} onLayout={(event) => setPageHeight(event.nativeEvent.layout.height)}>
            {pageHeight > 0 && (
              <ResultPages height={pageHeight} page={page} onPageChange={setPage}>
                {/* Page 1 : le résultat, jamais de défilement ni de débordement (le geste vertical ouvre les détails). */}
                {/* Blocs également espacés (`resultat.md` § 4) : l'espace libre se partage entre eux. */}
                <View style={{ flex: 1, overflow: 'hidden', justifyContent: 'space-between', gap: tokens.space[5], paddingHorizontal: tokens.space[5] }}>
                  <ResultHeader
                    style={{ display: 'contents' }}
                    outcome={cancelled ? 'draw' : outcome}
                    topic={compact ? undefined : topicName}
                    category={topic.category}
                    official={topic.official}
                    me={{
                      name: myName,
                      src: myAvatar,
                      tier: myTier,
                      score: myScore,
                      streak: streakOf(data.rounds, 'myAnswer'),
                      premium: me.player.premium,
                      bubble: chat?.bubbles.me,
                      onOpen: openPlayer(myId),
                    }}
                    opponent={{
                      name: opponentName,
                      src: bot ? undefined : playerAvatar(opponent?.player),
                      tier: opponentTier,
                      score: theirScore,
                      streak: streakOf(data.rounds, 'opponentAnswer'),
                      premium: !bot && (opponent?.player.premium ?? false),
                      here: chat ? data.opponentPresent : undefined,
                      bubble: chat?.bubbles.opponent,
                      // Le robot, un compte supprimé et un invité n'ont pas de fiche.
                      onOpen: bot || opponent?.player.guest ? undefined : openPlayer(opponentId),
                    }}
                  />
                  {bot || cancelled ? (
                    <Notice
                      tone="training"
                      title={cancelled ? t('result.cancelled') : t('room.training')}
                      message={cancelled ? t('result.cancelledText') : t('result.trainingText')}
                    />
                  ) : guest ? (
                    <Notice tone="live" icon={TrophyIcon} title={t('guest.keepTitle')} message={t('guest.keepText')} />
                  ) : data.friendly ? (
                    <Notice tone="info" title={t('result.friendly')} message={t('result.friendlyText')} />
                  ) : (
                    <ResultProgress
                      rank={{
                        elo: rating,
                        delta: data.elo?.rated ? data.elo.ratingChange : 0,
                        rank: tierLabel(tier),
                        floor,
                        next: next && { rank: tierLabel(next.tier), at: next.at },
                      }}
                      mastery={{
                        tier: mastery ? tierLabel(mastery.tier as TierCode) : '—',
                        next: mastery?.nextTier ? tierLabel(mastery.nextTier as TierCode) : undefined,
                        gained: mastery?.xpGained ?? 0,
                        remaining: mastery?.remainingXp ?? 0,
                        state: pendingGains ? 'pending' : 'done',
                      }}
                    />
                  )}
                  {/* Actions collées au bandeau : un seul bloc en bas, l'espace libre va aux autres. */}
                  <View style={{ gap: tokens.space[3] }}>
                    {guest ? (
                      <View style={{ gap: tokens.space[3] }}>
                        <Button full icon={UserCircleIcon} onPress={() => ask('keep')}>
                          {t('guest.createAccount')}
                        </Button>
                        {again}
                      </View>
                    ) : (
                      <View style={{ gap: tokens.space[3] }}>
                        {chat && !short && (
                          <Button full variant="gray" tone="neutral" icon={SmileyIcon} {...chat.interact}>
                            {t('chat.interact')}
                          </Button>
                        )}
                        <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
                          {chat && short && iconRow && <IconButton size="L" variant="gray" icon={SmileyIcon} label={t('chat.interact')} {...chat.interact} />}
                          <View style={{ flex: 1 }}>{again}</View>
                          <View style={{ flex: 1 }}>
                            <Button
                              full
                              variant="gray"
                              tone="neutral"
                              // Le libellé tient sur la demi-largeur en prenant sur la marge, comme au lab (`nowrap`).
                              style={{ paddingHorizontal: tokens.space[3] }}
                              loading={matchmaking.isPending}
                              disabled={training.isPending || rematch.sending}
                              onPress={() => matchmaking.mutate(topic.topicId, { intro: true })}
                            >
                              {t('result.newOpponent')}
                            </Button>
                          </View>
                        </View>
                      </View>
                    )}
                    <SwipeHint
                      direction="up"
                      title={t('result.details')}
                      hint={t('result.swipeUp')}
                      label={t('result.openDetails')}
                      accessibilityHint={t('mobile.result.reviewA11y')}
                      bottomInset={insets.bottom}
                      onPress={() => setPage(1)}
                    />
                  </View>
                </View>
                {/* Page 2 : Détails du duel. */}
                <View style={{ flex: 1, paddingBottom: insets.bottom + tokens.space[3] }}>
                  <DuelReview gameId={gameId} rounds={reviewRounds} myName={myName} opponentName={opponentName} canReport compact={compact} />
                </View>
              </ResultPages>
            )}
          </View>
        </View>
      </TopBannerFrame>
      {chat?.sheet}
    </>
  )
}
