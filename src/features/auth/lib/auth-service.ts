import { ENDPOINTS } from '@/lib/endpoints'
import type { SuspensionInfo } from '@/shared/types/session'
import type { FacebookCredential } from './facebook'
import { t } from '@/lib/i18n'

/** Action qu'identity demande avant d'admettre le joueur ([compte](docs/api/compte.md#connexion)). */
export type SignInAction = 'BIRTH_DATE' | 'TERMS'

export interface SessionTokens {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
}

/**
 * Connexion mobile d'identity (`MobileSignInResponse`) : `GRANTED` porte les jetons ; `ACTIONS_REQUIRED` porte la
 * connexion en attente (`signInId`, 15 min) et ce qu'il reste à faire.
 */
export interface MobileSignIn {
  status: 'GRANTED' | 'ACTIONS_REQUIRED'
  userId: string
  email: string
  signInId: string | null
  actions: SignInAction[]
  termsVersion: string | null
  tokens: SessionTokens | null
}

interface ProblemDetail {
  type?: string
  title?: string
  status?: number
  detail?: string
  suspendedUntil?: string
  suspensionReason?: string
}

/** Erreur d'authentification identity, avec un message prêt à afficher. */
export class IdentityAuthError extends Error {
  readonly status?: number
  readonly type?: string
  /** Compte suspendu (`403`) : fin et motif annoncés par identity. */
  readonly suspension?: SuspensionInfo

  constructor(message: string, status?: number, type?: string, suspension?: SuspensionInfo) {
    super(message)
    this.name = 'IdentityAuthError'
    this.status = status
    this.type = type
    this.suspension = suspension
  }
}

/** Lu à l'appel : la langue peut changer après le chargement du module. */
const network = () => t('common.checkConnection')

async function send(url: string, method: 'GET' | 'POST' | 'PUT', body?: unknown): Promise<Response> {
  try {
    return await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new IdentityAuthError(t('mobile.auth.connectionFailed', { network: network() }))
  }
}

async function readError(response: Response, fallback: string): Promise<IdentityAuthError> {
  const problem = (await response.json().catch(() => null)) as ProblemDetail | null
  const suspension = response.status === 403 ? { until: problem?.suspendedUntil, reason: problem?.suspensionReason } : undefined
  return new IdentityAuthError(problem?.detail ?? problem?.title ?? fallback, response.status, problem?.type, suspension)
}

/** Lit une connexion ; une connexion admise sans jetons est une réponse incomplète. */
async function readSignIn(response: Response, fallback: string): Promise<MobileSignIn> {
  if (!response.ok) throw await readError(response, fallback)
  const signIn = (await response.json()) as MobileSignIn
  if (signIn.status === 'GRANTED' && !signIn.tokens) throw new IdentityAuthError(t('mobile.auth.incomplete'), response.status)
  return signIn
}

/** Identity répond toujours 202 (anti-énumération) : on passe au code même sans compte existant. */
export async function requestLoginCode(email: string): Promise<void> {
  const response = await send(ENDPOINTS.auth.requestLoginCode, 'POST', { email: email.trim() })
  if (!response.ok) throw await readError(response, t('mobile.auth.sendFailed', { network: network() }))
}

export async function loginWithCode(email: string, code: string): Promise<MobileSignIn> {
  const response = await send(ENDPOINTS.auth.loginWithCode, 'POST', { email: email.trim(), code: code.trim() })
  return readSignIn(response, t('onboarding.code.wrong'))
}

/** Échange un ID token Google natif contre une connexion. */
export async function loginWithGoogle(idToken: string): Promise<MobileSignIn> {
  const response = await send(ENDPOINTS.auth.loginWithGoogle, 'POST', { idToken })
  return readSignIn(response, t('mobile.auth.google.failedRetry'))
}

/** Échange une identité Facebook native contre une connexion (iOS : ID token + nonce ; Android : access token). */
export async function loginWithFacebook(credential: FacebookCredential): Promise<MobileSignIn> {
  const body = 'idToken' in credential ? { idToken: credential.idToken, nonce: credential.nonce } : { accessToken: credential.accessToken }
  const response = await send(ENDPOINTS.auth.loginWithFacebook, 'POST', body)
  return readSignIn(response, t('mobile.auth.facebook.failedRetry'))
}

/** Accomplit l'action date de naissance d'une connexion en attente. */
export async function completeBirthDate(signInId: string, birthDate: string): Promise<MobileSignIn> {
  const response = await send(`${ENDPOINTS.auth.signIn(signInId)}/birth-date`, 'PUT', { birthDate })
  return readSignIn(response, t('birth.error'))
}

/** Accomplit l'action CGU d'une connexion en attente, à la version qu'elle présente. */
export async function acceptTerms(signInId: string, version: string): Promise<MobileSignIn> {
  const response = await send(`${ENDPOINTS.auth.signIn(signInId)}/terms`, 'PUT', { version })
  return readSignIn(response, t('terms.error'))
}

/** Reprend une session refusée au rafraîchissement (`interaction_required`), sans nouveau code. */
export async function resumeSignIn(refreshToken: string): Promise<MobileSignIn> {
  const response = await send(ENDPOINTS.auth.resume, 'POST', { refreshToken })
  return readSignIn(response, t('mobile.auth.incomplete'))
}
