import { Stack } from 'expo-router'
import { useTheme } from '@/design-system'
import { AvatarDraftProvider } from '@/features/avatar'

/** Ouvert directement (Coffre, déblocage d'un article), Mon avatar garde sous lui Éditer le profil, qui enregistre son choix. */
export const unstable_settings = { anchor: 'index' }

/** Éditer le profil, et Mon avatar poussé par-dessus : un seul brouillon, enregistré d'un coup. */
export default function EditProfileStack() {
  const { colors } = useTheme()
  return (
    <AvatarDraftProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </AvatarDraftProvider>
  )
}
