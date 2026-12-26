import { errorText } from '@/lib/errors'

/** Ce qu'une connexion en échec dit : la raison du serveur ou du réseau, sinon le message du fournisseur ou de l'app. */
export function signInErrorText(error: (Error & { statusCode?: number; network?: boolean }) | null | undefined) {
  if (!error) return undefined
  return error.statusCode || error.network ? errorText(error) : error.message
}
