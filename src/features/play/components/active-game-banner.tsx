import { useEffect, useRef } from 'react'
import { usePathname } from 'expo-router'
import { useShellScreen } from '@joutio/client/home'
import { Banner, TopicVisual } from '@/design-system'
import { router } from '@/shared/navigation/router'
import { useT } from '@/lib/i18n'

/** Partie en cours à proposer (`ShellScreen.activeGames`, la plus ancienne d'abord), hors de son propre écran de duel. */
export function useBannerGame() {
  const games = useShellScreen().data?.activeGames
  const pathname = usePathname()
  return [...(games ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).find((game) => pathname !== `/duel/${game.gameId}`)
}

/**
 * Signale au layout `(app)` s'il y a une partie en cours à proposer. `useBannerGame` lit l'écran courant
 * (`usePathname`) : isolé ici, un changement d'onglet ne rend plus de nouveau le layout, ni avec lui tous les écrans
 * qui portent la bande.
 */
export function BannerGameWatch({ onChange }: { onChange: (present: boolean) => void }) {
  const present = useBannerGame() !== undefined
  useEffect(() => {
    onChange(present)
  }, [present, onChange])
  return null
}

/**
 * Bande « Partie en cours » (`feedback.md`) : même place que la bannière de connexion, en haut de la fenêtre. Une seule
 * bande à la fois, la connexion l'emporte (choix du layout `(app)`). Garde la dernière partie pendant sa sortie.
 */
export function ActiveGameBanner({ safeTop }: { safeTop: number }) {
  const t = useT()
  const current = useBannerGame()
  const last = useRef(current)
  if (current) last.current = current
  const game = current ?? last.current
  if (!game) return null
  return (
    <Banner
      safeTop={safeTop}
      tone="live"
      visual={<TopicVisual category={game.topic.category} pictogram={game.topic.pictogramUrl ?? undefined} image={game.topic.bannerUrl ?? undefined} />}
      title={t('ongoing.title')}
      message={game.topic.name}
      action={{
        label: t('ongoing.join'),
        onPress: () => router.push({ pathname: '/duel/[gameId]', params: { gameId: game.gameId } }),
      }}
    />
  )
}
