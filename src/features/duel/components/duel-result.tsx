import { errorText } from '@/lib/errors'
import { isBonusRound, ROUNDS, useResultScreen, type ResultScreen, type ReviewRound } from '@joutio/client/game'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Button,
  ChatCircleIcon,
  EloSummary,
  EmptyState,
  FlagIcon,
  GiftIcon,
  IconButton,
  LightningIcon,
  MasteryRing,
  Notice,
  ResultHeader,
  SplashLogo,
  SwipeHint,
  TOP_BAR_HEIGHT,
  tokens,
  TopBannerFrame,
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
import { tierLabel } from '@/features/topic/lib/format'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { botTier, rankOf, tierOf } from '@/shared/utils/tier'
import { useRematchRequest } from '../hooks/use-rematch-request'
import { DuelReview } from './duel-review'
import { ResultPages } from './result-pages'
import { ResultProgress } from './result-progress'
import { unlocksOf } from '../lib/unlocks'

/**
 * Hauteur des pages sous laquelle le résultat passe en compact (`resultat.md` § 4 bis) : l'iPhone Duo plié et les petits
 * téléphones (360 × 780) y passent, les téléphones de référence non.
 */
const COMPACT_RESULT_HEIGHT = 690

/** Écart entre l'en-tête, la progression et les actions de la page 1. */
const BLOCK_GAP = tokens.space[5] + tokens.space[2]

/** Chat d'après-duel (écran mocké, le BFF n'a pas de messagerie) : masqué jusqu'à une prochaine itération (2026-11-13). */
const RESULT_CHAT_ENABLED = false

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
 * résultat classé (issue, Elo, maîtrise, revanche, nouvel adversaire, détails) ou d'entraînement. L'écran vient du BFF
 * (`useResultScreen`), relu à chaque part comptée de la récompense.
 */
export function DuelResult({ gameId, celebrate = true }: DuelResultProps) {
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
          description={errorText(result.error)}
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
  const openPlayer = useOpenPlayer()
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
  const myName = me.player.pseudonym
  const opponentName = bot ? t('topic.bot') : (opponent?.player.pseudonym ?? t('topic.opponent'))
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
  const outcomeLabel = { win: t('result.win'), loss: t('mobile.result.loss'), draw: t('mobile.result.draw'), forfeit: t('result.forfeit') }[outcome]
  const chatRecap = t('result.chatRecap', { topic: topicName, outcome: outcomeLabel, mine: myScore, theirs: theirScore })
  const pendingReward = data.reward === null
  const { tier, floor, next } = rankOf(rating)
  const eloSummary = (
    <EloSummary
      compact={compact}
      elo={rating}
      delta={data.elo?.rated ? data.elo.ratingChange : 0}
      rank={tierLabel(tier)}
      floor={floor}
      next={next && { rank: tierLabel(next.tier), at: next.at }}
    />
  )
  const masteryRing = (size: number) => (
    <MasteryRing
      tier={mastery ? tierLabel(mastery.tier as TierCode) : '—'}
      next={mastery?.nextTier ? tierLabel(mastery.nextTier as TierCode) : undefined}
      gained={mastery?.xpGained ?? 0}
      remaining={mastery?.remainingXp ?? 0}
      size={size}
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
                  {opponentId && (
                    <IconButton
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
                            canBlock: '1',
                          },
                        })
                      }
                    />
                  )}
                </>
              )}
              {rewards > 0 && <IconButton icon={GiftIcon} label={t('result.rewards')} onPress={openRewards} />}
            </View>
            <IconButton icon={XIcon} label={t('result.quit')} onPress={() => router.back()} />
          </View>
          <View style={{ flex: 1 }} onLayout={(event) => setPageHeight(event.nativeEvent.layout.height)}>
            {pageHeight > 0 && (
              <ResultPages height={pageHeight} page={page} onPageChange={setPage}>
                {/* Page 1 : le résultat, jamais de défilement ni de débordement (le geste vertical ouvre les détails). */}
                <View style={{ flex: 1, overflow: 'hidden' }}>
                  {/* Trois zones à place fixe (`resultat.md` § 4) : en-tête en haut, actions en bas, progression dans le reste. */}
                  <View style={{ flex: 1, gap: BLOCK_GAP, paddingHorizontal: tokens.space[5], paddingBottom: tokens.space[3] }}>
                    <ResultHeader
                      outcome={cancelled ? 'draw' : outcome}
                      topic={topicName}
                      category={topic.category}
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
                        premium: !bot && (opponent?.player.premium ?? false),
                        // Le robot et un compte supprimé n'ont pas de fiche.
                        onOpen: bot ? undefined : openPlayer(opponentId),
                      }}
                    />
                    {bot || cancelled ? (
                      <View style={{ flex: 1, justifyContent: 'center' }}>
                        <Notice
                          tone="training"
                          title={cancelled ? t('result.cancelled') : t('room.training')}
                          message={cancelled ? t('result.cancelledText') : t('result.trainingText')}
                        />
                      </View>
                    ) : (
                      <ResultProgress compact={compact} rank={eloSummary} mastery={masteryRing} />
                    )}
                    <View style={{ flexDirection: 'row', gap: tokens.space[3] }}>
                      <View style={{ flex: 1 }}>
                        {bot ? (
                          <Button
                            full
                            icon={LightningIcon}
                            loading={training.isPending}
                            disabled={matchmaking.isPending}
                            onPress={() => training.mutate({ topicId: topic.topicId, difficulty })}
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
                {/* Page 2 : Détails du duel. */}
                <View style={{ flex: 1, paddingBottom: insets.bottom + tokens.space[3] }}>
                  <DuelReview gameId={gameId} rounds={reviewRounds} myName={myName} opponentName={opponentName} canReport compact={compact} />
                </View>
              </ResultPages>
            )}
          </View>
        </View>
      </TopBannerFrame>
    </>
  )
}
