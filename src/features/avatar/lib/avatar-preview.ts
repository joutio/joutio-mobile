import { useSessionScreen } from '@joutio/client/account'
import type { AvatarStyle, PlayerAvatar } from '@joutio/client/player'
import { useCallback } from 'react'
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

/** SVG de l'avatar du joueur connecté (`SessionScreen.player`) ; `undefined` : initiales. */
export function useMyAvatar(): string | undefined {
  return playerAvatar(useSessionScreen().data?.player)
}

/** Aperçu de chaque style à partir d'un avatar (par défaut celui du joueur connecté), pour les cartes de récompense. */
export function useAvatarPreview(avatar?: PlayerAvatar | null) {
  const player = useSessionScreen().data?.player
  const base = avatar === undefined ? (player?.avatar ?? null) : avatar
  const seed = player?.playerId ?? 'joutio'
  return useCallback((style: AvatarStyle) => playerAvatar({ playerId: seed, avatar: withStyle(base, style) }), [base, seed])
}
