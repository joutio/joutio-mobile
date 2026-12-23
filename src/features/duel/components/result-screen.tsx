import { useLocalSearchParams } from 'expo-router'
import { DuelResult } from './duel-result'

/**
 * Résultat d'une partie passée, ouvert depuis l'historique (`/result/{gameId}`), sans ouvrir l'arène ; les déblocages
 * ne sont pas rejoués.
 */
export function ResultScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>()
  return <DuelResult gameId={gameId} celebrate={false} />
}
