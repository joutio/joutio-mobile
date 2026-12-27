import { router } from '@/shared/navigation/router'

/** Ouvre un salon ; l'écran lit son sujet et ses joueurs. */
export const openRoom = (roomId: string, replace = false) => router[replace ? 'replace' : 'push']({ pathname: '/room/[roomId]', params: { roomId } })
