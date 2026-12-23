import type { PlayerAvatar, PlayerCard } from '@joutio/client/player'
import { dicebearSvg } from '@/shared/avatar/render'
import type { AvatarOptions, AvatarStyleId } from '@/shared/avatar/styles'
import { BACKGROUND_COLORS } from '@/shared/avatar/styles/palettes'

/** Rendu des avatars (options partagées avec `joutio-web`, graine = `playerId`). */

export { BACKGROUND_COLORS }

const cache = new Map<string, string>()
const CACHE_LIMIT = 600

/** Options DiceBear d'un avatar du domaine (`{ style, traits }`) ; `null` : le style nu `BASE`, en initiales. */
export function avatarOptionsOf(avatar: PlayerAvatar | null | undefined): AvatarOptions | null {
  if (!avatar || avatar.style === 'BASE') return null
  return { ...avatar.traits, style: avatar.style.toLowerCase() as AvatarStyleId }
}

/** SVG d'un avatar stylé ; `null` pour les initiales (`primitives.md` § Identité d'un joueur). */
export function avatarSvg(options: AvatarOptions | null, seed: string): string | null {
  if (!options) return null
  const key = `${seed}:${JSON.stringify(options)}`
  const cached = cache.get(key)
  if (cached) return cached
  const svg = dicebearSvg(options, seed)
  if (cache.size >= CACHE_LIMIT) cache.clear()
  cache.set(key, svg)
  return svg
}

/** Avatar d'un joueur, de **ses** options et de sa graine ; `undefined` : initiales. */
export function playerAvatar(player: Pick<PlayerCard, 'playerId' | 'avatar'> | null | undefined): string | undefined {
  return player ? (avatarSvg(avatarOptionsOf(player.avatar), player.playerId) ?? undefined) : undefined
}
