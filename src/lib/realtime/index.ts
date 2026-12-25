import { createRealtime } from '@joutio/client/core'
import { ensureFreshAccessToken } from '../auth'
import { config } from '../config'

/** La connexion temps réel de l'appareil ; `useRealtime` l'ouvre et la ferme. */
export const realtime = createRealtime({
  url: `${config.apiUrl.replace(/^http/, 'ws')}/ws`,
  accessToken: () => ensureFreshAccessToken(),
  // React Native : le WebSocket ne transmet pas l'octet NUL des trames texte.
  stomp: { forceBinaryWSFrames: true, appendMissingNULLonIncoming: true },
})
