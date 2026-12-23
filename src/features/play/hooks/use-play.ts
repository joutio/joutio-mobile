import { quotaProblemOf, useSettingsScreen, useUpdateAutoTrain } from '@joutio/client/account'
import { BOT_DIFFICULTIES, useCreateRoom, useIssueChallenge, useStartMatchmaking as useStartMatchmakingAction, type BotDifficulty } from '@joutio/client/game'
import type { TopicItem } from '@joutio/client/topics'
import { create } from 'zustand'
import { toast } from '@/design-system'
import { showQuotaDialog } from '@/features/challenges/lib/quota'
import { t } from '@/lib/i18n'
import { getItem, setItem } from '@/lib/storage'
import { router } from '@/shared/navigation/router'

/** Le sujet d'un lancement : son identifiant, et son nom pour les feuilles et les toasts. */
export type PlayTopic = Pick<TopicItem, 'topicId' | 'name'>

/** Suite donnée par l'écran appelant (fermer une feuille) une fois l'action acceptée. */
interface Then {
  onSuccess?: () => void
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
    set: (enabled: boolean) => command.mutate({ body: { enabled } }, { onError: () => toast.error(t('play.settingError')) }),
  }
}

/* ───────────────────────── Lancements ───────────────────────── */

const launchError = (title: string) => toast.error(title, { description: t('home.errorText') })

/** Échec de création d'un salon bot : garde-fou anti-spam identique pour tous (P22), Premium n'y change rien. */
export const botRoomError = (error: unknown) =>
  quotaProblemOf(error) === 'rooms' ? toast.error(t('play.botQuotaError'), { description: t('play.botQuotaText') }) : launchError(t('play.trainingError'))

/** Ouvre un salon ; l'écran lit son sujet et ses joueurs. */
export const openRoom = (roomId: string) => router.push({ pathname: '/room/[roomId]', params: { roomId } })

/** Entraînement contre le robot : le salon bot se prépare, puis le duel s'ouvre. */
export function useStartTraining() {
  const create = useCreateRoom()
  return {
    isPending: create.isPending,
    mutate: ({ topicId, difficulty }: { topicId: string; difficulty: BotDifficulty }, then?: Then) =>
      create.mutate(
        { body: { topicId, type: 'BOT', difficulty } },
        {
          onSuccess: ({ roomId }) => {
            then?.onSuccess?.()
            openRoom(roomId)
          },
          onError: botRoomError,
        },
      ),
  }
}

/** « Défier le monde » : la recherche démarre, puis son écran s'ouvre. */
export function useStartMatchmaking() {
  const start = useStartMatchmakingAction()
  return {
    isPending: start.isPending,
    mutate: (topicId: string, then?: Then) =>
      start.mutate(
        { body: { topicId } },
        {
          onSuccess: ({ matchmakingId }) => {
            then?.onSuccess?.()
            router.push({ pathname: '/matchmaking/[matchmakingId]', params: { matchmakingId } })
          },
          onError: () => launchError(t('play.matchmakingError')),
        },
      ),
  }
}

/** Salon partagé par lien : il s'ouvre dès que le serveur renvoie son identifiant. */
export function useCreatePrivateRoom() {
  const create = useCreateRoom()
  return {
    isPending: create.isPending,
    mutate: (topicId: string, then?: Then) =>
      create.mutate(
        { body: { topicId, type: 'SHARED', difficulty: null } },
        {
          onSuccess: ({ roomId }) => {
            then?.onSuccess?.()
            openRoom(roomId)
          },
          onError: (error) => showQuotaDialog(error) || launchError(t('play.roomError')),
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
          onError: (error) => showQuotaDialog(error) || launchError(t('play.challengeError')),
        },
      ),
  }
}
