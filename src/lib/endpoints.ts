import { config } from './config'

/**
 * Ce que l'app appelle elle-même : auth native de `identity.joutio.com` (absolue ; l'auth mobile retourne directement les
 * jetons, seul le refresh passe par `/oauth2/token`) et envoi d'images. Tout le reste du serveur passe par les hooks de la
 * lib.
 */
export const ENDPOINTS = {
  auth: {
    guests: `${config.identityUrl}/api/auth/mobile/guests`,
    requestLoginCode: `${config.identityUrl}/api/auth/mobile/request-login-code`,
    loginWithCode: `${config.identityUrl}/api/auth/mobile/login-with-code`,
    loginWithGoogle: `${config.identityUrl}/api/auth/mobile/login-with-google`,
    loginWithFacebook: `${config.identityUrl}/api/auth/mobile/login-with-facebook`,
    signIn: (signInId: string) => `${config.identityUrl}/api/auth/mobile/sign-ins/${encodeURIComponent(signInId)}`,
    resume: `${config.identityUrl}/api/auth/mobile/resume`,
    logout: `${config.identityUrl}/api/auth/mobile/logout`,
    token: `${config.identityUrl}/oauth2/token`,
  },
  media: '/api/media',
} as const
