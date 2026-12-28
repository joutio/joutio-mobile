import { draftRefusalOf, useNewTopic, type CreationQuotaItem } from '@joutio/client/workshop'
import { FloatingButton, PlusIcon } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { announceRefusal } from '../hooks/use-authoring'

/** Bouton flottant de l'onglet Création : ouvre un sujet vide, enregistré plus tard. */
export function CreateTopicButton({ quota }: { quota: CreationQuotaItem }) {
  const t = useT()
  const reset = useNewTopic((state) => state.reset)
  return (
    <FloatingButton
      icon={PlusIcon}
      onPress={() => {
        // Le plafond de brouillons se juge ici, avant toute saisie.
        const refusal = draftRefusalOf(quota)
        if (refusal) return announceRefusal(refusal, t('workshop.createError'))
        reset()
        router.push('/workshop/new')
      }}
    >
      {t('workshop.create')}
    </FloatingButton>
  )
}
