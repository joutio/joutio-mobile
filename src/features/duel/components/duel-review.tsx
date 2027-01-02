import PagerView, { type PagerViewRef } from '@expo/ui/community/pager-view'
import { Image } from 'expo-image'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import {
  AnswerTimingRow,
  Button,
  CheckIcon,
  EmptyState,
  FlagIcon,
  ListChecksIcon,
  QuestionBlock,
  RoundReviewTabs,
  Text,
  tokens,
  useTheme,
  type AnswerCardProps,
  type ReviewAnswer,
  type ReviewRoundTab,
} from '@/design-system'
import type { AnswerView, QuestionChoice, ReviewRound } from '@joutio/client/game'
import { router } from '@/shared/navigation/router'
import { useReportedQuestions } from '../reported-store'
import { useT } from '@/lib/i18n'

const GUTTER = tokens.space[5]

const answerOf = (answer: AnswerView | null): ReviewAnswer => {
  if (!answer?.choice) return 'none'
  return answer.correct ? 'correct' : 'wrong'
}

interface ReviewPageProps {
  round: ReviewRound
  myName: string
  opponentName: string
}

/** Une manche rejouée. Mémoïsée : changer de question ou de detent ne la re-rend pas. */
const ReviewPage = memo(function ReviewPage({ round, myName, opponentName }: ReviewPageProps) {
  const { colors } = useTheme()
  const { text, answers, imageUrl, imageAlt } = round.question
  const mine = round.myAnswer?.choice ? round.myAnswer : undefined
  const theirs = round.opponentAnswer?.choice ? round.opponentAnswer : undefined
  const first = mine && (!theirs || mine.timeMs <= theirs.timeMs) ? 'me' : theirs ? 'opponent' : undefined
  const cards = useMemo<(AnswerCardProps & { key: string })[]>(
    () =>
      (Object.keys(answers) as QuestionChoice[]).sort().map((choice) => {
        const isMine = mine?.choice === choice
        const isTheirs = theirs?.choice === choice
        return {
          key: choice,
          label: answers[choice] ?? '',
          state: choice === round.correctAnswer ? 'correct' : isMine || isTheirs ? 'wrong' : 'unchosen',
          notch: isMine && isTheirs ? 'both' : isMine ? 'me' : isTheirs ? 'opp' : 'none',
        }
      }),
    [answers, mine?.choice, theirs?.choice, round.correctAnswer],
  )
  return (
    <View style={{ flex: 1, gap: tokens.space[4], paddingHorizontal: GUTTER }}>
      <AnswerTimingRow
        first={first}
        me={{ name: myName, seconds: mine ? mine.timeMs / 1000 : undefined, points: mine?.points ?? 0 }}
        opponent={{ name: opponentName, seconds: theirs ? theirs.timeMs / 1000 : undefined, points: theirs?.points ?? 0 }}
      />
      <View style={{ flex: 1, minHeight: 0 }}>
        <QuestionBlock text={text} image={imageUrl ?? undefined} imageAlt={imageAlt ?? undefined} layout="2x2" answers={cards} notchColor={colors.bg} />
      </View>
    </View>
  )
})

/**
 * « Détails du duel » (`resultat.md` § 6) : seconde page verticale du résultat, sous la barre fixe. Onglets des
 * manches, temps de réponse, question rejouée avec ses réponses (mêmes ratios que le duel, image réduite à la place
 * disponible). Les onglets de manche pilotent seuls le carousel (ni points ni flèches) ; on peut aussi balayer entre
 * les questions (pager natif Expo UI), les onglets suivent. « Signaler la question » ouvre sa feuille. Pseudonymes
 * partout, jamais « toi ».
 *
 * <p>Le composant reste monté avec le résultat : la question consultée est conservée d'une page à l'autre, et les
 * images sont préchargées dès l'ouverture du résultat.</p>
 */
export const DuelReview = memo(function DuelReview({
  gameId,
  rounds,
  myName,
  opponentName,
  canReport,
  compact = false,
}: {
  gameId: string
  /** Les manches closes, dans l'ordre (`ResultScreen.rounds`). */
  rounds: readonly ReviewRound[]
  myName: string
  opponentName: string
  canReport: boolean
  /** Écran court : onglets de manche sans les points (`RoundReviewTabs`). */
  compact?: boolean
}) {
  const t = useT()
  const images = useMemo(() => [...new Set(rounds.map((round) => round.question.imageUrl).filter((url): url is string => Boolean(url)))], [rounds])
  const [index, setIndex] = useState(0)
  // Manche affichée, suivie pendant le glissé (onglets et points à jour avant l'arrêt du pager) ; un rendu par changement.
  const shown = useRef(0)
  const follow = useCallback((next: number) => {
    if (next === shown.current) return
    shown.current = next
    setIndex(next)
  }, [])
  const reported = useReportedQuestions((state) => state.ids)
  const pager = useRef<PagerViewRef>(null)
  // Défilement lancé par un onglet : les manches traversées ne sont pas suivies, l'onglet touché reste choisi.
  const jumping = useRef(false)

  useEffect(() => {
    if (images.length === 0) return
    void Promise.all(images.map((url) => Image.prefetch(url))).catch(() => undefined)
  }, [images])

  const tabs = useMemo<ReviewRoundTab[]>(
    () => rounds.map((item) => ({ me: answerOf(item.myAnswer), opponent: answerOf(item.opponentAnswer), points: item.myAnswer?.points ?? 0 })),
    [rounds],
  )
  // Pages stables : le pager reçoit les mêmes enfants tant que la partie ne change pas.
  const pages = useMemo(
    () =>
      rounds.map((item) => (
        <View key={String(item.round)} style={{ flex: 1 }}>
          <ReviewPage round={item} myName={myName} opponentName={opponentName} />
        </View>
      )),
    [rounds, myName, opponentName],
  )

  const count = rounds.length
  const go = useCallback(
    (next: number) => {
      const target = Math.min(count - 1, Math.max(0, next))
      if (target === shown.current) return
      follow(target)
      jumping.current = true
      pager.current?.setPage(target)
    },
    [count, follow],
  )

  if (count === 0)
    return (
      <View style={{ flex: 1 }}>
        <Text variant="headline" accessibilityRole="header" style={{ paddingHorizontal: GUTTER }}>
          {t('result.details')}
        </Text>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState icon={ListChecksIcon} title={t('result.reviewEmpty')} description={t('result.reviewEmptyText')} />
        </View>
      </View>
    )

  const round = rounds[index]
  const questionId = round?.question.questionId ?? null
  const done = questionId !== null && reported.includes(questionId)
  const report = () => {
    if (!questionId || !round) return
    const { text, answers, imageUrl } = round.question
    router.push({
      pathname: '/report/question/[questionId]',
      params: {
        questionId,
        gameId,
        subtitle: t('result.questionOf', { index: index + 1, total: count }),
        text,
        answer: answers[round.correctAnswer] ?? '',
        imageUrl: imageUrl ?? undefined,
      },
    })
  }

  return (
    <>
      <View style={{ flex: 1, gap: tokens.space[4] }}>
        <View style={{ gap: tokens.space[4], paddingHorizontal: GUTTER }}>
          <Text variant="headline" accessibilityRole="header">
            {t('result.details')}
          </Text>
          <RoundReviewTabs me={myName} opponent={opponentName} value={index} onChange={go} rounds={tabs} compact={compact} />
        </View>
        <PagerView
          ref={pager}
          style={{ flex: 1 }}
          initialPage={0}
          onPageScroll={(event) => {
            if (jumping.current) return
            follow(Math.min(count - 1, Math.max(0, Math.round(event.nativeEvent.position + event.nativeEvent.offset))))
          }}
          onPageScrollStateChanged={(event) => {
            // Le doigt reprend la main, ou le pager est arrivé.
            if (event.nativeEvent.pageScrollState !== 'settling') jumping.current = false
          }}
          onPageSelected={(event) => follow(event.nativeEvent.position)}
        >
          {pages}
        </PagerView>
        {canReport && (
          <View style={{ paddingHorizontal: GUTTER }}>
            <Button variant="plain" tone="neutral" size="M" full icon={done ? CheckIcon : FlagIcon} disabled={done || !questionId} onPress={report}>
              {done ? t('result.questionReported') : t('result.reportQuestion')}
            </Button>
          </View>
        )}
      </View>
    </>
  )
})
