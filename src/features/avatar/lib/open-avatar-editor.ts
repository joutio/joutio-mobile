import { router } from '@/shared/navigation/router'

/** Mon avatar, posé sur Éditer le profil : Valider y rend son choix, et c'est cet écran qui l'enregistre. */
export const openAvatarEditor = () => router.push('/edit-profile/avatar', { withAnchor: true })
