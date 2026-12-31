import { router } from '@/shared/navigation/router'

/**
 * Mon avatar, posé sur Éditer le profil : Valider y rend son choix, et c'est cet écran qui l'enregistre.
 * `tab` : la partie à montrer (`glasses`), si l'avatar en cours l'a ; sinon, Style.
 */
export const openAvatarEditor = (tab?: string) => router.push({ pathname: '/edit-profile/avatar', params: { tab } }, { withAnchor: true })
