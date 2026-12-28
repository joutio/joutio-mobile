import { Image } from 'expo-image'
import { useEffect, useState } from 'react'
import { readServerNow } from '@/lib/realtime/server-clock'

/**
 * Instant serveur rafraîchi à `intervalMs` : horloge **locale** de l'écran (chrono, scènes), corrigée du décalage
 * serveur. Aucun appel réseau : seul le temps qui passe est relu.
 */
export function useServerNow(intervalMs = 100) {
  const [now, setNow] = useState(readServerNow)
  useEffect(() => {
    const timer = setInterval(() => setNow(readServerNow()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

/** Charge une image dans le cache de l'appareil ; un échec est retenté une fois et ne retient personne. */
export const loadImage = async (src: string) => {
  const load = () => Image.prefetch(src, 'memory-disk').catch(() => false)
  if (!(await load())) await load()
}

/**
 * Précharge les images des questions dès la création de la partie (`GAME_CREATED` les donne dans l'ordre des
 * manches), pendant le face-à-face : une connexion faible ne coûte pas de temps de réponse. La première d'abord (elle
 * arrive en premier), puis les autres ensemble ; un échec est retenté une fois.
 */
export function usePrefetchQuestionImages(urls: readonly string[]) {
  const key = urls.join('|')
  useEffect(() => {
    const unique = [...new Set(key.split('|').filter(Boolean))]
    if (unique.length === 0) return
    let cancelled = false
    const prefetch = async (batch: string[]) => {
      if (batch.length === 0 || cancelled) return
      const ok = await Image.prefetch(batch, 'memory-disk').catch(() => false)
      if (!ok && !cancelled) await Image.prefetch(batch, 'memory-disk').catch(() => false)
    }
    const [first, ...rest] = unique
    void prefetch(first ? [first] : []).then(() => prefetch(rest))
    return () => {
      cancelled = true
    }
  }, [key])
}
