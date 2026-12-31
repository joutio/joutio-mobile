import { useSessionScreen } from '@joutio/client/account'
import type { AvatarStyle, AvatarTrait, CosmeticLook, PlayerAvatar } from '@joutio/client/player'
import { defaultOptionsFor, type AvatarStyleId } from '@/shared/avatar/styles'
import { playerAvatar } from '@/shared/utils/avatar'

/** L'avatar nu : les initiales, sans aucun réglage (2026-11-12). */
export const BASE_AVATAR: PlayerAvatar = { style: 'BASE', traits: {} }

/**
 * L'avatar dans un autre style. Le style courant garde ses attributs tels quels (le tirage DiceBear en dépend) ; un
 * autre style part de ses réglages de référence (`defaults` du web), le fond conservé.
 */
export function withStyle(avatar: PlayerAvatar | null, style: AvatarStyle): PlayerAvatar {
  const current = avatar ?? BASE_AVATAR
  if (current.style === style) return current
  if (style === 'BASE') return BASE_AVATAR
  const { style: _style, ...defaults } = defaultOptionsFor(style.toLowerCase() as AvatarStyleId)
  const traits = Object.fromEntries(Object.entries(defaults).filter((entry): entry is [string, string] => entry[1] !== undefined))
  const background = current.traits.backgroundColor
  return { style, traits: background ? { ...traits, backgroundColor: background } : traits }
}

/** L'avatar avec cette valeur d'un trait, dans le style où elle existe. */
export function withTrait(avatar: PlayerAvatar | null, { style, trait, value }: AvatarTrait): PlayerAvatar {
  const styled = withStyle(avatar, style)
  return { ...styled, traits: { ...styled.traits, [trait]: value } }
}

/** SVG de l'avatar du joueur connecté (`SessionScreen.player`) ; `undefined` : initiales. */
export function useMyAvatar(): string | undefined {
  return playerAvatar(useSessionScreen().data?.player)
}

/** Aperçu d'un article à partir de l'avatar du joueur connecté : dans son style, ou avec son trait ; `undefined` : initiales, ou une emote. */
export function useAvatarPreview({ avatarStyle, avatarTrait }: Pick<CosmeticLook, 'avatarStyle' | 'avatarTrait'>): string | undefined {
  const player = useSessionScreen().data?.player
  const worn = player?.avatar ?? null
  const avatar = avatarTrait ? withTrait(worn, avatarTrait) : avatarStyle ? withStyle(worn, avatarStyle) : null
  return playerAvatar({ playerId: player?.playerId ?? 'joutio', avatar })
}
