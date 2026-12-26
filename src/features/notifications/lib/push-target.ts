export interface PushNotice {
  notificationId: string
  userId: string
  type: 'CHALLENGE_RECEIVED' | 'WIZZ' | 'TOPIC_MEMBER_ADDED'
  sourceId: string
  gameId: string | null
  expiresAt: string
}

/** Les données du push n'autorisent aucune URL ni action arbitraire. */
export function parsePushNotice(value: unknown): PushNotice | null {
  if (!value || typeof value !== 'object') return null
  const data = value as Record<string, unknown>
  if (
    typeof data.notificationId !== 'string' ||
    !data.notificationId ||
    typeof data.userId !== 'string' ||
    !data.userId ||
    (data.type !== 'CHALLENGE_RECEIVED' && data.type !== 'WIZZ' && data.type !== 'TOPIC_MEMBER_ADDED') ||
    typeof data.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(data.expiresAt)) ||
    typeof data.sourceId !== 'string' ||
    !data.sourceId ||
    (data.gameId != null && typeof data.gameId !== 'string')
  )
    return null
  return {
    notificationId: data.notificationId,
    userId: data.userId,
    type: data.type,
    sourceId: data.sourceId,
    gameId: typeof data.gameId === 'string' && data.gameId ? data.gameId : null,
    expiresAt: data.expiresAt,
  }
}
