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
  /** `null` pour un invité. */
  email: string | null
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

/**
 * Erreur d'identity. Un refus du serveur porte `statusCode` et `type`, une requête non arrivée `network` : l'écran en
 * dit la raison (`signInErrorText`). Sans l'un ni l'autre, `message` est prêt à afficher.
 */
export class IdentityAuthError extends Error {
  readonly statusCode?: number
  readonly network?: boolean
  readonly type?: string
  /** Compte suspendu (`403`) : fin et motif annoncés par identity. */
  readonly suspension?: SuspensionInfo

  constructor(
    message: string,
    { statusCode, network, type, suspension }: Partial<Pick<IdentityAuthError, 'statusCode' | 'network' | 'type' | 'suspension'>> = {},
  ) {
    super(message)
    this.name = 'IdentityAuthError'
    this.statusCode = statusCode
    this.network = network
    this.type = type
    this.suspension = suspension
  }
}

async function send(url: string, method: 'GET' | 'POST' | 'PUT', body?: unknown): Promise<Response> {
  try {
    return await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new IdentityAuthError('Network request failed', { network: true })
  }
}

async function readError(response: Response): Promise<IdentityAuthError> {
  const problem = (await response.json().catch(() => null)) as ProblemDetail | null
  const suspension = response.status === 403 ? { until: problem?.suspendedUntil, reason: problem?.suspensionReason } : undefined
  return new IdentityAuthError(problem?.detail ?? `HTTP ${response.status}`, { statusCode: response.status, type: problem?.type, suspension })
}

/** Lit une connexion ; une connexion admise sans jetons est une réponse incomplète. */
async function readSignIn(response: Response): Promise<MobileSignIn> {
  if (!response.ok) throw await readError(response)
  const signIn = (await response.json()) as MobileSignIn
  if (signIn.status === 'GRANTED' && !signIn.tokens) throw new IdentityAuthError(t('mobile.auth.incomplete'))
  return signIn
}

/** Identity répond toujours 202 (anti-énumération) : on passe au code même sans compte existant. */
export async function requestLoginCode(email: string): Promise<void> {
  const response = await send(ENDPOINTS.auth.requestLoginCode, 'POST', { email: email.trim() })
  if (!response.ok) throw await readError(response)
}

/** Jouer sans compte : identity ouvre la session d'un invité. */
export async function enterAsGuest(): Promise<MobileSignIn> {
  return readSignIn(await send(ENDPOINTS.auth.guests, 'POST'))
}

/**
 * L'invité qui se connecte, désigné par son jeton de renouvellement : une adresse inconnue en fait ce compte, une adresse connue ouvre
 * l'autre ([compte](docs/api/compte.md#jouer-sans-compte)). Absent sans session.
 */
export type GuestToken = string | undefined

export async function loginWithCode(email: string, code: string, guestToken: GuestToken): Promise<MobileSignIn> {
  const response = await send(ENDPOINTS.auth.loginWithCode, 'POST', { email: email.trim(), code: code.trim(), guestToken })
  return readSignIn(response)
}

/** Échange un ID token Google natif contre une connexion. */
export async function loginWithGoogle(idToken: string, guestToken: GuestToken): Promise<MobileSignIn> {
  const response = await send(ENDPOINTS.auth.loginWithGoogle, 'POST', { idToken, guestToken })
  return readSignIn(response)
}

/** Échange une identité Facebook native contre une connexion (iOS : ID token + nonce ; Android : access token). */
export async function loginWithFacebook(credential: FacebookCredential, guestToken: GuestToken): Promise<MobileSignIn> {
  const body = 'idToken' in credential ? { idToken: credential.idToken, nonce: credential.nonce } : { accessToken: credential.accessToken }
  const response = await send(ENDPOINTS.auth.loginWithFacebook, 'POST', { ...body, guestToken })
  return readSignIn(response)
}

/** Accomplit l'action date de naissance d'une connexion en attente. */
export async function completeBirthDate(signInId: string, birthDate: string): Promise<MobileSignIn> {
  const response = await send(`${ENDPOINTS.auth.signIn(signInId)}/birth-date`, 'PUT', { birthDate })
  return readSignIn(response)
}

/** Accomplit l'action CGU d'une connexion en attente, à la version qu'elle présente. */
export async function acceptTerms(signInId: string, version: string): Promise<MobileSignIn> {
  const response = await send(`${ENDPOINTS.auth.signIn(signInId)}/terms`, 'PUT', { version })
  return readSignIn(response)
}

/** Reprend une session refusée au rafraîchissement (`interaction_required`), sans nouveau code. */
export async function resumeSignIn(refreshToken: string): Promise<MobileSignIn> {
  const response = await send(ENDPOINTS.auth.resume, 'POST', { refreshToken })
  return readSignIn(response)
}
