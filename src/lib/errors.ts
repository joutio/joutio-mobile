import { errorMessageOf } from '@joutio/client/core/errors'
import { toast } from '@/design-system'
import { currentLanguage } from '@/lib/i18n'

/** Erreur d'une action : le toast dit la raison (`errorMessageOf`), `title` nomme l'action quand il n'y en a pas. */
export function toastError(error: unknown, title?: string) {
  const message = errorMessageOf(error, currentLanguage(), title)
  toast.error(message.title, { description: message.text })
}

/** Erreur d'une lecture : la phrase de l'écran en échec. */
export const errorText = (error: unknown) => errorMessageOf(error, currentLanguage()).text
