const TYPES = ['CHALLENGE_RECEIVED', 'WIZZ', 'OPPONENT_WAITING', 'TOPIC_MEMBER_ADDED', 'CHAT_MESSAGE', 'PLAYER_REGISTERED'] as const

export interface PushNotice {
  notificationId: string
  userId: string
  type: (typeof TYPES)[number]
  sourceId: string
  gameId: string | null
  /** Salon d'un message envoyé avant la partie. */
  roomId: string | null
  expiresAt: string
}

/** Les données du push n'autorisent aucune URL ni action arbitraire. */
export function parsePushNotice(value: unknown): PushNotice | null {
  if (!value || typeof value !== 'object') return null
  const data = value as Record<string, unknown>
  const type = TYPES.find((known) => known === data.type)
  if (
    typeof data.notificationId !== 'string' ||
    !data.notificationId ||
    typeof data.userId !== 'string' ||
    !data.userId ||
    !type ||
    typeof data.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(data.expiresAt)) ||
    typeof data.sourceId !== 'string' ||
    !data.sourceId ||
    (data.gameId != null && typeof data.gameId !== 'string') ||
    (data.roomId != null && typeof data.roomId !== 'string')
  )
    return null
  return {
    notificationId: data.notificationId,
    userId: data.userId,
    type,
    sourceId: data.sourceId,
    gameId: typeof data.gameId === 'string' && data.gameId ? data.gameId : null,
    roomId: typeof data.roomId === 'string' && data.roomId ? data.roomId : null,
    expiresAt: data.expiresAt,
  }
}
