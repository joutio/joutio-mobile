import { nextStreakMilestone, type BadgeItem } from '@joutio/client/player'
import { isBonusRound, ROUNDS, useResultScreen, type ResultScreen, type ReviewRound } from '@joutio/client/game'
import { titleLabel, type MasteryTier } from '@joutio/client/topics'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  AppTheme,
  BadgeUnlock,
  Button,
  ChatCircleIcon,
  EloSummary,
  EmptyState,
  FlagIcon,
  IconButton,
  LightningIcon,
  MasteryRing,
  Notice,
  RankPromotion,
  ResultHeader,
  SplashLogo,
  StreakUnlock,
  SwipeHint,
  TitleUnlock,
  TOP_BAR_HEIGHT,
  tokens,
  TopBannerFrame,
  UnlockSequence,
  useScreenTopInset,
  useTheme,
  WarningCircleIcon,
  XIcon,
  type MatchOutcome,
  type RoundResult,
  type TierCode,
} from '@/design-system'
import { useOpenPlayer } from '@/features/me'
import { useStartMatchmaking, useStartTraining, useBotDifficulty } from '@/features/play/hooks/use-play'
import { badgeUnlockOf } from '@/features/profile/lib/badges'
import { useShare } from '@/features/share'
import { BlockPlayerDialog } from '@/features/social/components/block-player-dialog'
import { useBlockPlayer } from '@/features/social/hooks/use-social'
import { useWearTitle } from '@/features/topic/hooks/use-topic'
import { formatNumber, tierLabel } from '@/features/topic/lib/format'
import { t, useLanguage, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { tierOf } from '@/shared/utils/tier'
import { useRematchRequest } from '../hooks/use-rematch-request'
import { DuelReview } from './duel-review'
import { ReportPlayerSheet } from './report-sheets'
import { ResultPages } from './result-pages'

/** Hauteur des pages sous laquelle le résultat passe en compact (`resultat.md` § 4 bis) : l'iPhone Duo plié y passe. */
const COMPACT_RESULT_HEIGHT = 640

/** Chat d'après-duel (écran mocké, le BFF n'a pas de messagerie) : masqué jusqu'à une prochaine itération (2026-11-13). */
const RESULT_CHAT_ENABLED = false

const ORDER = Object.keys(tokens.tier) as TierCode[]

type Unlock =
  | { kind: 'streak'; days: number }
  | { kind: 'rank'; from: TierCode; tier: TierCode }
  | { kind: 'title'; tier: MasteryTier; title: string | null }
  | { kind: 'badge'; badge: BadgeItem }

/**
 * Déblocages de la partie, dans l'ordre de la spec (série, rang, titres, puis badges), tous décidés par le serveur :
 * le jour de série ouvert (`streakDay`), le palier d'Elo avant / après, les titres des paliers atteints
 * (`mastery.reachedTitles`) et les badges du duel. Un entraînement contre le bot ne débloque rien.
 */
function unlocksOf(result: ResultScreen): Unlock[] {
  const unlocks: Unlock[] = result.streakDay ? [{ kind: 'streak', days: result.streakDay }] : []
  const elo = result.elo
  if (elo?.rated && elo.ratingChange > 0) {
    const from = tierOf(elo.rating - elo.ratingChange)
    const tier = tierOf(elo.rating)
    if (from !== tier) unlocks.push({ kind: 'rank', from, tier })
  }
  for (const reached of result.mastery?.reachedTitles ?? []) unlocks.push({ kind: 'title', tier: reached.tier, title: reached.title })
  for (const badge of result.badges) unlocks.push({ kind: 'badge', badge })
  return unlocks
}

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

const BOT_LEVEL = (): Record<string, string> => ({ EASY: t('result.botEasy'), NORMAL: t('result.botNormal'), HARD: t('result.botHard') })

interface DuelResultProps {
  gameId: string
  /** Faux pour une partie consultée depuis l'historique : les déblocages ont déjà été célébrés. */
  celebrate?: boolean
}

/**
 * Résultat d'un duel (`resultat.md`) : la séquence de déblocages d'abord (série, rang, titres, badges), puis le résultat
 * classé (issue, Elo, maîtrise, revanche, nouvel adversaire, détails) ou d'entraînement. L'écran vient du BFF
 * (`useResultScreen`), relu à chaque part comptée de la récompense.
 *
 * <p>Le résultat suit le thème du joueur (décision du 2026-11-13), y compris quand il s'affiche dans l'arène, toujours
 * sombre : `AppTheme` lui rend le thème de l'app. Seule la séquence de déblocages reste sombre (`UnlockSequence`).</p>
 */
export function DuelResult(props: DuelResultProps) {
  return (
    <AppTheme>
      <DuelResultLoader {...props} />
    </AppTheme>
  )
}

function DuelResultLoader({ gameId, celebrate = true }: DuelResultProps) {
  const t = useT()
  const { colors } = useTheme()
  const result = useResultScreen(gameId)
  // Une partie pas encore close côté lecture (`IN_PROGRESS`) se relit sur le signal de la partie.
  if (result.data && result.data.outcome !== 'IN_PROGRESS') return <DuelResultContent gameId={gameId} data={result.data} celebrate={celebrate} />
  if (result.isError)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: tokens.space[5], justifyContent: 'center' }}>
        <EmptyState
          icon={WarningCircleIcon}
          title={t('result.loadError')}
          description={t('home.errorText')}
          action={
            <View style={{ gap: tokens.space[3], alignSelf: 'stretch' }}>
              <Button style={{ alignSelf: 'center' }} loading={result.isRefetching} onPress={() => void result.refetch()}>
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
  const language = useLanguage()
  const openPlayer = useOpenPlayer()
  const wear = useWearTitle()
  const training = useStartTraining()
  const matchmaking = useStartMatchmaking()
  const difficulty = useBotDifficulty((state) => state.difficulty)
  const shareLink = useShare()
  const [step, setStep] = useState(0)
  const [sequenceDone, setSequenceDone] = useState(!celebrate)
  const [wornTier, setWornTier] = useState<MasteryTier | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [blockOpen, setBlockOpen] = useState(false)
  // Deux pages verticales fixes (résultat, Détails du duel), hauteur mesurée sous la barre.
  const [pageHeight, setPageHeight] = useState(0)
  // Zone des pages trop courte (iPhone Duo plié) : résultat compact (`resultat.md` § 4 bis).
  const compact = pageHeight > 0 && pageHeight < COMPACT_RESULT_HEIGHT
  const [page, setPage] = useState(0)

  const { topic, me, opponent } = data
  const topicName = topic.name
  const myId = me.player.playerId
  const opponentId = opponent?.player.playerId ?? null
  const bot = data.botDifficulty !== null
  const cancelled = data.outcome === 'CANCELLED'
  const hasReview = !cancelled && data.rounds.length > 0
  const myName = me.player.pseudonym
  const opponentName = bot ? t('topic.bot') : (opponent?.player.pseudonym ?? t('topic.opponent'))
  const myScore = data.myScore
  const theirScore = data.opponentScore
  const outcome: MatchOutcome = data.forfeiterId === myId ? 'forfeit' : data.outcome === 'WIN' ? 'win' : data.outcome === 'LOSS' ? 'loss' : 'draw'
  const rematch = useRematchRequest({ opponentId, topicId: topic.topicId, gameId })
  const block = useBlockPlayer({ playerId: opponentId ?? '', pseudonym: opponentName })
  const myAvatar = playerAvatar(me.player)
  // Elo du bilan de la partie, à défaut l'Elo courant (le serveur choisit) ; le cadre de rang s'en déduit.
  const rating = data.elo?.rating ?? me.rating ?? 0
  const myTier = data.elo || me.rating !== null ? tierOf(rating) : undefined
  const opponentRating = data.elo?.opponentRated ? data.elo.opponentRating : null
  const opponentTier = opponentRating === null ? undefined : tierOf(opponentRating)
  const unlocks = celebrate && !sequenceDone ? unlocksOf(data) : []
  const mastery = data.mastery

  // ─── Séquence de déblocages : une page par déblocage, balayables ───
  if (unlocks.length > 0) {
    const current = unlocks[Math.min(step, unlocks.length - 1)]
    const share = () =>
      current &&
      shareLink({
        kind: 'topic',
        id: topic.topicId,
        message:
          current.kind === 'streak'
            ? t('result.shareStreak', { days: current.days })
            : current.kind === 'rank'
              ? t('result.shareRank', { tier: tierLabel(current.tier) })
              : current.kind === 'badge'
                ? t('result.shareBadge', { badge: badgeUnlockOf(current.badge, t).name })
                : t('result.shareTitle', { topic: topicName }),
      })
    const pages = unlocks.map((unlock) => {
      if (unlock.kind === 'streak')
        return <StreakUnlock key="streak" days={unlock.days} nextRule={nextStreakMilestone(unlock.days) === 7 ? t('result.streakMicah') : undefined} />
      if (unlock.kind === 'rank') {
        const nextTier = ORDER[ORDER.indexOf(unlock.tier) + 1]
        return (
          <RankPromotion
            key={`rank-${unlock.tier}`}
            from={unlock.from}
            tier={unlock.tier}
            next={nextTier}
            name={myName}
            src={myAvatar}
            text={t('result.rankText')}
            nextRule={nextTier ? t('result.rankNext', { elo: formatNumber(tokens.tier[nextTier].minElo) }) : undefined}
          />
        )
      }
      if (unlock.kind === 'badge') {
        const shown = badgeUnlockOf(unlock.badge, t)
        return (
          <BadgeUnlock
            key={`badge-${unlock.badge.code}`}
            tier={unlock.badge.tier}
            badge={shown.name}
            family={shown.family}
            icon={shown.icon}
            text={shown.text}
          />
        )
      }
      // Le dernier palier atteint est celui de la maîtrise : son suivant et l'XP qui y mène viennent du serveur.
      const current = mastery?.tier === unlock.tier
      const nextTier = current ? (mastery?.nextTier ?? undefined) : undefined
      return (
        <TitleUnlock
          key={`title-${unlock.tier}`}
          tier={unlock.tier}
          title={titleLabel({ tier: unlock.tier, topicName, custom: unlock.title }, language)}
          topic={topicName}
          text={t('result.titleText')}
          next={nextTier}
          nextRule={nextTier && mastery ? t('result.titleNext', { xp: formatNumber(mastery.xp + mastery.remainingXp) }) : undefined}
          worn={wornTier === unlock.tier}
          wearing={wear.wearing?.topicId === topic.topicId && wear.wearing.tier === unlock.tier}
          onWear={() => wear.mutate({ topicId: topic.topicId, tier: unlock.tier }, { onSuccess: () => setWornTier(unlock.tier) })}
        />
      )
    })
    return (
      <TopBannerFrame style={{ backgroundColor: colors.bg }}>
        <UnlockSequence pages={pages} step={step} onStepChange={setStep} onDone={() => setSequenceDone(true)} onShare={share} />
      </TopBannerFrame>
    )
  }

  // ─── Résultat ───
  const outcomeLabel = { win: t('result.win'), loss: t('mobile.result.loss'), draw: t('mobile.result.draw'), forfeit: t('result.forfeit') }[outcome]
  const chatRecap = t('result.chatRecap', { topic: topicName, outcome: outcomeLabel, mine: myScore, theirs: theirScore })
  const nextTier = myTier ? ORDER[ORDER.indexOf(myTier) + 1] : undefined
  const nextElo = nextTier
    ? tokens.tier[nextTier].minElo > rating
      ? t('result.nextEloLeft', {
          tier: tierLabel(nextTier),
          elo: formatNumber(tokens.tier[nextTier].minElo),
          left: formatNumber(tokens.tier[nextTier].minElo - rating),
        })
      : t('result.nextElo', { tier: tierLabel(nextTier), elo: formatNumber(tokens.tier[nextTier].minElo) })
    : undefined
  const pendingReward = data.reward === null
  const eloSummary = (
    <EloSummary
      compact={compact}
      elo={rating}
      delta={data.elo?.rated ? data.elo.ratingChange : 0}
      // Écran court : sans le prochain rang, la place manque (2026-11-14).
      next={compact ? undefined : nextElo}
    />
  )
  const masteryRing = (
    <MasteryRing
      tier={mastery ? tierLabel(mastery.tier as TierCode) : '—'}
      next={mastery?.nextTier ? tierLabel(mastery.nextTier as TierCode) : undefined}
      gained={mastery?.xpGained ?? 0}
      remaining={mastery?.remainingXp ?? 0}
      size={compact ? 104 : 150}
      compact={compact}
      state={pendingReward ? 'pending' : 'done'}
    />
  )

  return (
    <>
      <TopBannerFrame style={{ backgroundColor: colors.bg }}>
        <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: screenTop }}>
          <View
            style={{ height: TOP_BAR_HEIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: tokens.space[3] }}
          >
            <View style={{ flexDirection: 'row', gap: tokens.space[2] }}>
              {!bot && !cancelled && (
                <>
                  {RESULT_CHAT_ENABLED && (
                    <IconButton
                      icon={ChatCircleIcon}
                      label={t('mobile.result.messageTo', { name: opponentName })}
                      badge="dot"
                      onPress={() =>
                        router.push({
                          pathname: '/result/[gameId]/chat',
                          params: { gameId, opponentName, recap: chatRecap },
                        })
                      }
                    />
                  )}
                  {opponentId && <IconButton icon={FlagIcon} label={t('result.reportPlayer', { name: opponentName })} onPress={() => setReportOpen(true)} />}
                </>
              )}
            </View>
            <IconButton icon={XIcon} label={t('result.quit')} onPress={() => router.back()} />
          </View>
          <View style={{ flex: 1 }} onLayout={(event) => setPageHeight(event.nativeEvent.layout.height)}>
            {pageHeight > 0 && (
              <ResultPages height={pageHeight} page={page} onPageChange={setPage} enabled={hasReview}>
                {/* Page 1 : le résultat, jamais de défilement ni de débordement (le geste vertical ouvre les détails). */}
                <View style={{ flex: 1, overflow: 'hidden', paddingBottom: hasReview ? 0 : insets.bottom + tokens.space[3] }}>
                  <View style={{ flex: 1, justifyContent: 'space-between', gap: tokens.space[5], paddingHorizontal: tokens.space[5] }}>
                    <ResultHeader
                      outcome={cancelled ? 'draw' : outcome}
                      topic={topicName}
                      me={{
                        name: myName,
                        src: myAvatar,
                        tier: myTier,
                        score: myScore,
                        streak: streakOf(data.rounds, 'myAnswer'),
                        premium: me.player.premium,
                        onOpen: openPlayer(myId),
                      }}
                      opponent={{
                        name: opponentName,
                        src: bot ? undefined : playerAvatar(opponent?.player),
                        tier: opponentTier,
                        score: theirScore,
                        streak: streakOf(data.rounds, 'opponentAnswer'),
                        meta: bot ? (BOT_LEVEL()[data.botDifficulty ?? ''] ?? t('topic.bot')) : undefined,
                        premium: !bot && (opponent?.player.premium ?? false),
                        // Le robot et un compte supprimé n'ont pas de fiche.
                        onOpen: bot ? undefined : openPlayer(opponentId),
                      }}
                    />
                    {bot || cancelled ? (
                      <Notice
                        tone="training"
                        title={cancelled ? t('result.cancelled') : t('room.training')}
                        message={cancelled ? t('result.cancelledText') : t('result.trainingText')}
                      />
                    ) : // Écran court : l'Elo et la maîtrise côte à côte, sans jamais passer à la ligne (la page ne défile pas) ; sinon deux blocs répartis dans la page.
                    compact ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[4] }}>
                        {eloSummary}
                        {masteryRing}
                      </View>
                    ) : (
                      <>
                        {eloSummary}
                        {masteryRing}
                      </>
                    )}
                    <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
                      <View style={{ flex: 1 }}>
                        {bot ? (
                          <Button
                            full
                            icon={LightningIcon}
                            loading={training.isPending}
                            onPress={() => {
                              router.back()
                              training.mutate({ topicId: topic.topicId, difficulty })
                            }}
                          >
                            {t('result.replay')}
                          </Button>
                        ) : (
                          <Button full icon={LightningIcon} loading={rematch.sending} disabled={rematch.state !== 'idle' || !opponentId} onPress={rematch.send}>
                            {rematch.state === 'pending' && rematch.countdown
                              ? t('result.rematchWaiting', { countdown: rematch.countdown })
                              : rematch.state === 'refused'
                                ? t('result.rematchRefused')
                                : t('result.rematch')}
                          </Button>
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Button
                          full
                          variant="gray"
                          tone="neutral"
                          loading={matchmaking.isPending}
                          onPress={() => {
                            router.back()
                            matchmaking.mutate(topic.topicId)
                          }}
                        >
                          {t('result.newOpponent')}
                        </Button>
                      </View>
                    </View>
                  </View>
                  {hasReview && (
                    <SwipeHint
                      direction="up"
                      title={t('result.details')}
                      hint={t('result.swipeUp')}
                      label={t('result.openDetails')}
                      accessibilityHint={t('mobile.result.reviewA11y')}
                      bottomInset={insets.bottom}
                      onPress={() => setPage(1)}
                    />
                  )}
                </View>
                {/* Page 2 : Détails du duel. */}
                {hasReview ? (
                  <View style={{ flex: 1, paddingBottom: insets.bottom + tokens.space[3] }}>
                    <DuelReview gameId={gameId} rounds={data.rounds} myName={myName} opponentName={opponentName} canReport compact={compact} />
                  </View>
                ) : null}
              </ResultPages>
            )}
          </View>
        </View>
      </TopBannerFrame>
      {opponentId && (
        <ReportPlayerSheet
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          userId={opponentId}
          name={opponentName}
          gameId={gameId}
          subtitle={t('result.reportContext', { topic: topicName })}
          onBlock={() => setBlockOpen(true)}
        />
      )}
      <BlockPlayerDialog open={blockOpen} name={opponentName} onClose={() => setBlockOpen(false)} onConfirm={() => block.mutate(true)} />
    </>
  )
}
