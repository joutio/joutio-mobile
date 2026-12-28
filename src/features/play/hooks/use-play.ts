import { quotaProblemOf, useSettingsScreen, useUpdateAutoTrain } from '@joutio/client/account'
import { BOT_DIFFICULTIES, useCreateRoom, useIssueChallenge, useCreateMatchmaking, type BotDifficulty } from '@joutio/client/game'
import { useVersusTransition } from '@/features/duel/lib/versus-transition'
import { openRoom } from '../lib/open-room'
import type { TopicItem } from '@joutio/client/topics'
import { create } from 'zustand'
import { toast } from '@/design-system'
import { showQuotaDialog } from '@/features/challenges/lib/quota'
import { t } from '@/lib/i18n'
import { getItem, setItem } from '@/lib/storage'
import { useResetOnReturn } from '@/shared/hooks/use-reset-on-return'
import { router } from '@/shared/navigation/router'
import { toastError } from '@/lib/errors'
import { useSearchTransition, type SearchedTopic } from '../lib/search-transition'
import { searchPlayers } from '../lib/search-players'

/** Le sujet d'un lancement : son identifiant, et son nom pour les feuilles et les toasts. */
export type PlayTopic = Pick<TopicItem, 'topicId' | 'name'>

/** Suite donnée par l'écran appelant (fermer une feuille) une fois l'action acceptée. */
interface Then {
  onSuccess?: () => void
  /** L'écran est quitté depuis un refus de plafond : fermer ses feuilles. */
  onLeave?: () => void
}

/* ───────────────────────── Difficulté du robot (mémoire locale à l'appareil) ───────────────────────── */

const DIFFICULTY_KEY = 'joutio.botDifficulty'

interface DifficultyState {
  difficulty: BotDifficulty
  set: (difficulty: BotDifficulty) => void
}

export const useBotDifficulty = create<DifficultyState>((set) => ({
  difficulty: 'NORMAL',
  set: (difficulty) => {
    set({ difficulty })
    void setItem(DIFFICULTY_KEY, difficulty)
  },
}))

void getItem(DIFFICULTY_KEY).then((stored) => {
  const difficulty = BOT_DIFFICULTIES.find((value) => value === stored)
  if (difficulty) useBotDifficulty.setState({ difficulty })
})

/* ───────────────────────── Préférence « entraînement si aucun adversaire » (réglages) ───────────────────────── */

/** Lue dans les réglages, vraie par défaut ; un refus s'affiche en toast, les réglages se relisent sur `SETTINGS`. */
export function useAutoTrain() {
  const settings = useSettingsScreen()
  const command = useUpdateAutoTrain()
  return {
    enabled: settings.data?.autoTrainOnTimeout ?? true,
    pending: command.isPending,
    set: (enabled: boolean) => command.mutate({ body: { enabled } }, { onError: (error) => toastError(error, t('play.settingError')) }),
  }
}

/* ───────────────────────── Lancements ───────────────────────── */

/** Échec de création d'un salon bot : garde-fou anti-spam identique pour tous (P22), Premium n'y change rien. */
export const botRoomError = (error: unknown) =>
  quotaProblemOf(error) === 'rooms' ? toast.error(t('play.botQuotaError'), { description: t('play.botQuotaText') }) : toastError(error, t('play.trainingError'))

/** Remplacer l'écran courant (« Rejouer » depuis un résultat) au lieu d'empiler : le bouton charge jusque-là. */
type LaunchOptions = { replace?: boolean }

/** Entraînement contre le robot : le face-à-face se ferme, le salon bot se prépare, puis le duel s'ouvre. */
export function useStartTraining({ replace = false }: LaunchOptions = {}) {
  const startFromRoom = useVersusTransition((versus) => versus.startFromRoom)
  const create = useCreateRoom()
  useResetOnReturn(create.reset)
  return {
    isPending: create.isPending || create.isSuccess,
    mutate: ({ topicId, difficulty }: { topicId: string; difficulty: BotDifficulty }, then?: Then) =>
      create.mutate(
        { body: { topicId, type: 'BOT', difficulty } },
        {
          onSuccess: ({ roomId }) => {
            then?.onSuccess?.()
            startFromRoom(roomId, { replace })
          },
          onError: botRoomError,
        },
      ),
  }
}

/**
 * « Défier le monde » : la recherche est créée, puis son écran s'ouvre et la démarre. Depuis la fiche sujet (`intro`), `SearchIntro`
 * couvre l'attente : la feuille se ferme tout de suite, et un échec rouvre les volets sur la fiche avec un toast.
 */
export function useStartMatchmaking({ replace = false }: LaunchOptions = {}) {
  const start = useCreateMatchmaking()
  const transition = useSearchTransition()
  useResetOnReturn(start.reset)
  return {
    isPending: start.isPending || start.isSuccess,
    mutate: (topicId: string, { intro, ...then }: Then & { intro?: SearchedTopic } = {}) => {
      const launch = () => {
        // Le temps de la réponse sert à dessiner les avatars de la carte, sans retarder la requête.
        requestIdleCallback(() => searchPlayers())
        // `mutateAsync` : la suite est jouée même si la fiche a été quittée entre-temps.
        void start.mutateAsync({ body: { topicId } }).then(
          ({ matchmakingId }) => {
            if (intro) transition.created()
            else then.onSuccess?.()
            router[replace ? 'replace' : 'push']({ pathname: '/matchmaking/[matchmakingId]', params: { matchmakingId } })
          },
          (error) => {
            const report = () => toastError(error, t('play.matchmakingError'))
            if (intro) transition.fail(report)
            else report()
          },
        )
      }
      if (!intro) return launch()
      transition.start(intro, launch)
      then.onSuccess?.()
    },
  }
}

/** Salon partagé par lien : il s'ouvre dès que le serveur renvoie son identifiant. */
export function useCreatePrivateRoom() {
  const create = useCreateRoom()
  useResetOnReturn(create.reset)
  return {
    isPending: create.isPending || create.isSuccess,
    mutate: (topicId: string, then?: Then) =>
      create.mutate(
        { body: { topicId, type: 'SHARED', difficulty: null } },
        {
          onSuccess: ({ roomId }) => {
            then?.onSuccess?.()
            openRoom(roomId)
          },
          onError: (error) => showQuotaDialog(error, then?.onLeave) || toastError(error, t('play.roomError')),
        },
      ),
  }
}

/** Défi nominatif : il rejoint les défis envoyés (écran Défis, signal `CHALLENGES`). */
export function useChallengePlayer() {
  const issue = useIssueChallenge()
  return {
    isPending: issue.isPending,
    opponentId: issue.isPending ? issue.variables?.body.opponentId : undefined,
    mutate: ({ topic, opponent }: { topic: PlayTopic; opponent: { playerId: string; pseudonym: string } }, then?: Then) =>
      issue.mutate(
        { body: { topicId: topic.topicId, opponentId: opponent.playerId, gameId: null } },
        {
          onSuccess: () => {
            then?.onSuccess?.()
            toast.success(t('play.challengeSent'), { description: t('common.dotPair', { a: opponent.pseudonym, b: topic.name }) })
          },
          onError: (error) => showQuotaDialog(error, then?.onLeave) || toastError(error, t('play.challengeError')),
        },
      ),
  }
}
