import { hasNewTopicContent, useNewTopic } from '@joutio/client/workshop'
import { Stack, useNavigation, usePreventRemove } from 'expo-router'
import { createContext, useContext, useEffect, useState } from 'react'
import { showDialog, useTheme, WarningIcon } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'

const Saved = createContext<(topicId: string) => void>(() => undefined)

/** Le sujet vient d'être enregistré : sa page remplace les écrans de saisie. */
export const useNewTopicSaved = () => useContext(Saved)

/** Les écrans d'un sujet pas encore enregistré : les quitter après une saisie demande confirmation. */
export function NewTopicLayout() {
  const t = useT()
  const { colors } = useTheme()
  const navigation = useNavigation()
  const dirty = useNewTopic(hasNewTopicContent)
  const [savedId, setSavedId] = useState<string>()
  type Action = Parameters<typeof navigation.dispatch>[0]
  const [discarding, setDiscarding] = useState<Action>()
  usePreventRemove(dirty && !savedId && !discarding, ({ data }) =>
    showDialog({
      icon: WarningIcon,
      title: t('workshop.discardTitle'),
      message: t('workshop.discardText'),
      actions: [
        { label: t('workshop.discard'), variant: 'tinted', tone: 'destructive', onPress: () => setDiscarding(data.action) },
        { label: t('workshop.keepEditing'), variant: 'plain', tone: 'neutral' },
      ],
    }),
  )
  // Déclarés après `usePreventRemove` : la garde est levée avant qu'on parte.
  useEffect(() => {
    if (!discarding) return
    useNewTopic.getState().reset()
    navigation.dispatch(discarding)
  }, [discarding, navigation])
  useEffect(() => {
    if (!savedId) return
    useNewTopic.getState().reset()
    router.replace({ pathname: '/workshop/[id]', params: { id: savedId } })
  }, [savedId])
  return (
    <Saved.Provider value={setSavedId}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </Saved.Provider>
  )
}
