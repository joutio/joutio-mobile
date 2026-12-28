import { toastError } from '@/lib/errors'
import {
  LATE_JOIN_MS,
  MAX_SCORE,
  ROUND_INTRO_MS,
  ROUNDS,
  VS_DURATION_MS,
  duelAbortOf,
  useDuelReady,
  Arena,
  forfeitSecondsOf,
  isBonusRound,
  useDuelScreen,
  useForfeitGame,
  type DuelState,
} from '@joutio/client/game'
import { useLocalSearchParams, usePreventRemove } from 'expo-router'
import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Banner,
  DuelHeader,
  haptic,
  QuestionBlock,
  RoundIntro,
  RoundUnder,
  ScoreGauge,
  showDialog,
  SplashLogo,
  TimerBar,
  tokens,
  TopBannerFrame,
  useDeviceSettings,
  useScreenTopInset,
  useTheme,
  useToastSuppression,
  VersusIntro,
  WarningIcon,
  WifiSlashIcon,
  type AnswerCardProps,
  type RoundResult,
} from '@/design-system'
import { useT } from '@/lib/i18n'
import { readServerNow, useServerClock } from '@/lib/realtime/server-clock'
import { router } from '@/shared/navigation/router'
import { useDuelArena } from '../hooks/use-duel-arena'
import { useDuelFaces } from '../hooks/use-duel-faces'
import { useVersusTransition } from '../lib/versus-transition'
import { loadImage, usePrefetchQuestionImages, useServerNow } from '../hooks/use-game'
import { DuelCancelled } from './duel-cancelled'
import { DuelResult } from './duel-result'

/** État vide le temps que l'écran arrive : l'arène attend sur sa scène `waiting`. */
const EMPTY_DUEL: DuelState = {
  gameId: '',
  status: 'IN_PROGRESS',
  ready: false,
  startedAt: null,
  endedAt: null,
  winnerId: null,
  forfeiterId: null,
  opponentForfeitAt: null,
  cancelReason: null,
  myScore: 0,
  opponentScore: 0,
  rounds: [],
  version: 0,
}

/** Pastilles des manches, d'après les réponses du joueur. */
function roundResults(game: DuelState, current: number): RoundResult[] {
  const rounds = new Arena(game).sortedRounds()
  return Array.from({ length: ROUNDS }, (_, index) => {
    const bonus = isBonusRound(index)
    const round = rounds[index]
    if (round?.status === 'CLOSED') {
      const correct = round.myAnswer?.correct === true
      return bonus ? (correct ? 'bonusCorrect' : 'bonusWrong') : correct ? 'correct' : 'wrong'
    }
    if (index === current) return bonus ? 'bonus' : 'current'
    return bonus ? 'bonus' : 'upcoming'
  })
}

/** `frozen` : le contenu reste tel qu'il a été rendu en dernier, le temps que l'annonce de manche le couvre. */
const Held = memo(
  function Held({ children }: { frozen: boolean; children: ReactNode }) {
    return children
  },
  (_, next) => next.frozen,
)

/**
 * Duel (`duel.md`) : sans onglets ni toasts. Le fil est piloté par les seuls instants serveur
 * (`sceneAt`) : face-à-face → manche → question → révélation → … → résultat. Le retour système ouvre l'abandon.
 */
export function DuelScreen() {
  const t = useT()
  const { gameId } = useLocalSearchParams<{ gameId: string }>()
  useServerClock()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const screenTop = useScreenTopInset()
  const screen = useDuelScreen(gameId)
  const now = useServerNow()
  const duel = screen.data ?? null
  const game = duel?.state ?? null
  // Lu ici, avec les autres hooks : jamais après les retours anticipés (chargement, résultat) ci-dessous.
  const answerDetails = useDeviceSettings((state) => state.answerDetails)
  usePrefetchQuestionImages(duel?.questionImageUrls ?? [])
  const arena = useDuelArena({
    gameId,
    game: game ?? EMPTY_DUEL,
    now,
    serverNow: () => now,
    refresh: () => void screen.refetch(),
  })
  const scene = arena.scene
  // Fin de partie : la scène décide (`sceneAt`). `GAME_ENDED` arrive avec la clôture de la dernière manche, dont la
  // révélation reste affichée `RESULT_DELAY_MS` pour que le joueur voie son verdict ; abandon ou annulation : tout de suite.
  const finished = scene.kind === 'result'

  // Le face-à-face de la transition reste jusqu'à ce que la partie dépasse sa fenêtre : l'arène prend alors le relais.
  const handOver = useVersusTransition((state) => state.handOver)
  const pastVersus = scene.kind !== 'waiting' && scene.kind !== 'vs'
  useEffect(() => {
    if (pastVersus) handOver(gameId)
  }, [pastVersus, gameId, handOver])
  // Le résultat n'est plus immersif : toasts et proposition de revanche y sont de nouveau affichés.
  useToastSuppression(!finished)

  // Rattrapage : une transition serveur attendue tarde, ou l'écho de ma réponse : la partie est relue.
  const overdue = 'overdue' in scene && scene.overdue
  const { refetch } = screen
  useEffect(() => {
    if (overdue || arena.pendingEchoOverdue) void refetch()
  }, [overdue, arena.pendingEchoOverdue, refetch])

  // Haptiques de la séquence (`specs/components/duel.md`).
  const lastScene = useRef<string>('')
  useEffect(() => {
    const id = `${scene.kind}-${'round' in scene ? scene.round : ''}`
    if (id === lastScene.current) return
    lastScene.current = id
    if (scene.kind === 'vs') haptic('medium')
    if (scene.kind === 'roundIntro' && scene.bonus) haptic('heavy')
    if (scene.kind === 'reveal') haptic(arena.yourPick && arena.yourPick === arena.correctAnswer ? 'success' : 'error')
  }, [scene, arena.yourPick, arena.correctAnswer])

  // Abandon : le retour système (et toute navigation arrière) ouvre la confirmation tant que la partie dure.
  const [abandoned, setAbandoned] = useState(false)
  const forfeit = useForfeitGame()
  const [introDone, setIntroDone] = useState<number | null>(null)
  // Manche dont l'annonce couvre l'écran : jusque-là, la révélation précédente reste dessous.
  const [introCovered, setIntroCovered] = useState<number | null>(null)
  const askAbandon = () =>
    showDialog({
      title: t('duel.abandonTitle'),
      message: t('mobile.duel.abandonTextShort'),
      icon: WarningIcon,
      tone: 'danger',
      actions: [
        {
          label: t('duel.abandon'),
          tone: 'destructive',
          onPress: () =>
            forfeit.mutateAsync({ path: { gameId } }).then(
              () => setAbandoned(true),
              (error: unknown) => toastError(error, t('duel.abandonError')),
            ),
        },
        { label: t('common.continue'), variant: 'plain' },
      ],
    })
  usePreventRemove(!finished && !abandoned, askAbandon)
  useEffect(() => {
    if (abandoned) router.back()
  }, [abandoned])

  const { topic, category, myName, opponentName, mySeat, opponentSeat, versus: faces } = useDuelFaces(duel)
  // Arrivé par le salon : le face-à-face est joué par la transition, au-dessus des écrans.
  const introduced = useVersusTransition((state) => state.played === gameId)
  // Partie relue sans transition (rechargement) : c'est le face-à-face de l'arène qui dit quand le joueur est prêt.
  const [versusInPlace, setVersusInPlace] = useState(false)
  const ready = useDuelReady(screen.data, { inPlace: versusInPlace && !introduced, loadImage })

  // Adversaire sans connexion : compte à rebours jusqu'à son forfait, à l'horloge serveur, annoncé une seule fois.
  const forfeitIn = forfeitSecondsOf(game?.opponentForfeitAt, now)
  const disconnectedAnnouncement = forfeitIn === null ? null : t('duel.disconnectedA11y', { name: opponentName })
  useEffect(() => {
    if (disconnectedAnnouncement) AccessibilityInfo.announceForAccessibility(disconnectedAnnouncement)
  }, [disconnectedAnnouncement])

  if (!duel || !game) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <SplashLogo variant="loading" />
      </View>
    )
  }

  // Partie expirée ou jamais lancée côté serveur : écran dédié, Elo inchangé (`etats-systeme.md`).
  if (game.status === 'CANCELED' && (game.cancelReason === 'GAME_EXPIRED' || game.cancelReason === 'PLAYERS_NOT_READY')) {
    const reason = game.cancelReason === 'PLAYERS_NOT_READY' ? duelAbortOf(undefined, game) : game.startedAt === null ? 'ABSENT' : 'EXPIRED'
    return <DuelCancelled reason={reason} topic={duel.topic} />
  }

  if (finished) return <DuelResult gameId={gameId} />

  const results = roundResults(game, arena.roundIndex)

  const versusScene = scene.kind === 'vs'
  const announcing = scene.kind === 'roundIntro' && introDone !== scene.round
  const introElapsed = scene.kind === 'roundIntro' && scene.elapsedMs > LATE_JOIN_MS ? scene.elapsedMs : 0
  // Manche 1 : le face-à-face reste dessous jusqu'à ce que l'annonce le couvre, et l'arène n'est posée qu'alors.
  const opening = announcing && scene.round === 0 && introCovered !== 0
  const versus = versusScene || opening

  // L'arène reste montée pendant les intros de manche : l'intro la recouvre puis se retire, sans écran vide si la
  // manche suivante (`ROUND_STARTED`) arrive un peu après la fin de l'intro.
  const playing = scene.kind === 'question' || scene.kind === 'reveal' || scene.kind === 'roundIntro'
  const revealed = scene.kind === 'reveal'
  // L'arène reste montée sous l'intro de manche ; l'apparition de l'énoncé et le dépliage des réponses attendent
  // sa fin, sinon l'animation se joue derrière l'overlay et le joueur ne voit jamais le piano.
  const introOpen = scene.kind === 'roundIntro' && introDone !== scene.round
  const questionReady = !introOpen
  // L'apparition des réponses n'est autorisée que dans la scène de question, une fois le temps de lecture écoulé
  // (ou à la révélation). Hors de la question, `answersShown` reste faux : un montage à la fin de l'intro ne doit
  // jamais figer les cartes à leur état final.
  const answersShown = questionReady && (scene.kind === 'reveal' || (scene.kind === 'question' && !scene.locked))
  // Retard figé par manche au premier regard (`useDuelArena`) : un joueur qui a vu l'intro n'est jamais « en retard »,
  // même si l'intro n'a pas signalé sa fin avant la question (horloge serveur en avance sur l'animation).
  const animateQuestion = !arena.joinedLate || introDone === arena.roundIndex
  const answers: (AnswerCardProps & { key: string })[] = arena.answers.map(({ choice, label }) => {
    const mine = arena.yourPick === choice || arena.pendingChoice === choice
    const theirs = revealed && arena.theirPick === choice
    let state: AnswerCardProps['state'] = 'rest'
    if (revealed) state = choice === arena.correctAnswer ? 'correct' : mine || theirs ? 'wrong' : 'unchosen'
    else if (mine) state = arena.yourCorrect === true ? 'correct' : arena.yourCorrect === false ? 'wrong' : 'pending'
    else if (!arena.isAnswerable) state = 'unchosen'
    const notch = mine && theirs ? 'both' : mine ? 'me' : theirs ? 'opp' : 'none'
    return { key: choice, label, state, notch, onPress: () => arena.handleAnswer(choice) }
  })

  const seconds = Math.max(0, Math.ceil(arena.timeLeftDisplay))
  // Scores et verdicts sont autoritaires dès PLAYER_ANSWERED, comme sur le web.
  // Le choix adverse et le verdict des autres cartes attendent la révélation finale.
  // Le chrono part à la fin de l'apparition des réponses (`timerRunning`), plein et figé avant.
  const timerState = scene.kind === 'question' && scene.timerRunning ? 'running' : 'frozen'

  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      {/* En tête, dans le flux : elle pousse l'arène sans couvrir le chrono ni les réponses, et porte la safe area. */}
      {forfeitIn !== null && (
        <Banner
          silent
          tone="warning"
          icon={WifiSlashIcon}
          title={t('duel.disconnected', { name: opponentName })}
          message={t('duel.forfeitIn', { seconds: forfeitIn })}
          safeTop={screenTop}
        />
      )}
      <View style={{ flex: 1, backgroundColor: colors.bg, overflow: 'hidden' }}>
        {versus && (
          // Avant le contenu : l'annonce de manche passe par-dessus.
          <RoundUnder playing={opening} duration={ROUND_INTRO_MS} elapsedMs={introElapsed} style={StyleSheet.absoluteFill}>
            <VersusIntro
              {...faces}
              animated
              stays
              progress={introduced || game.rounds.some((round) => round.introAt != null) ? 1 : ready ? 0.75 : 0.5}
              duration={VS_DURATION_MS}
              // Déjà joué par la transition, ou arrivé après sa fenêtre : la scène est en place.
              elapsedMs={!introduced && scene.kind === 'vs' ? scene.elapsedMs : VS_DURATION_MS}
              onHeld={() => setVersusInPlace(true)}
            />
          </RoundUnder>
        )}
        {playing && (
          // Sous l'annonce de manche, l'arène suit le volet en parallaxe.
          <RoundUnder
            playing={announcing}
            duration={ROUND_INTRO_MS}
            elapsedMs={introElapsed}
            style={{ flex: 1 }}
          >
          {!opening && (
          <Held frozen={scene.kind === 'roundIntro' && introDone !== scene.round && introCovered !== scene.round}>
          <View style={{ flex: 1, paddingTop: forfeitIn === null ? screenTop : 0 }}>
            <TimerBar
              seconds={arena.timeLeftDisplay}
              state={timerState}
              first={arena.firstAnswerPctValue === null ? undefined : (arena.firstAnswerPctValue / 100) * 10}
              deadline={timerState === 'running' && arena.answerDeadlineAt ? { at: arena.answerDeadlineAt, now: readServerNow } : undefined}
            />
            <DuelHeader
              me={{
                name: myName,
                ...mySeat,
                score: arena.myScore,
                scoreState: arena.gauge.you === 'idle' ? 'rest' : arena.gauge.you,
              }}
              opponent={{
                name: opponentName,
                ...opponentSeat,
                score: arena.theirScore,
                scoreState: arena.gauge.them === 'idle' ? 'rest' : arena.gauge.them,
              }}
              seconds={seconds}
              timerState={timerState}
            />
            {/* Comme le lab : jauges posées sur les bords, bloc avec ses marges (16 côtés, 8 haut, zone sûre + 16 bas). */}
            <View style={{ flex: 1, minHeight: 0 }}>
              <ScoreGauge
                style={{ position: 'absolute', top: 0, bottom: 0, left: 0 }}
                value={arena.myScore}
                max={MAX_SCORE}
                label={t('duel.score', { name: myName })}
                state={arena.gauge.you !== 'idle' ? arena.gauge.you : 'rest'}
              />
              <ScoreGauge
                style={{ position: 'absolute', top: 0, bottom: 0, right: 0 }}
                value={arena.theirScore}
                max={MAX_SCORE}
                label={t('duel.score', { name: opponentName })}
                state={arena.gauge.them !== 'idle' ? arena.gauge.them : 'rest'}
              />
              <View style={{ flex: 1, paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: insets.bottom + tokens.space[5] }}>
                <QuestionBlock
                  // Remonté à la fin de l'intro pour rejouer l'énoncé et les réponses à la première frame visible.
                  key={`question-${arena.roundIndex}-${questionReady ? 'ready' : 'intro'}`}
                  // Vide sous l'annonce : sa sortie découvre la place de la question, qui entre ensuite.
                  text={introOpen ? '' : arena.questionText}
                  image={introOpen ? undefined : (arena.imageUrl ?? undefined)}
                  imageAlt={arena.imageAlt ?? undefined}
                  answers={answers}
                  answersShown={answersShown}
                  animated={animateQuestion}
                  details={answerDetails}
                />
              </View>
            </View>
          </View>
          </Held>
          )}
          </RoundUnder>
        )}
        {scene.kind === 'roundIntro' && introDone !== scene.round && (
          <RoundIntro
            key={`intro-${scene.round}`}
            round={scene.round + 1}
            total={ROUNDS}
            topic={topic}
            category={category}
            results={results}
            bonus={scene.bonus}
            animated
            duration={ROUND_INTRO_MS}
            elapsedMs={introElapsed}
            onCovered={() => setIntroCovered(scene.round)}
            onComplete={() => setIntroDone(scene.round)}
          />
        )}
        {scene.kind === 'waiting' && (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <SplashLogo variant="loading" />
          </View>
        )}
      </View>
    </TopBannerFrame>
  )
}
