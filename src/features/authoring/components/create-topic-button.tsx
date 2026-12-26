import { useCreateTopic } from '@joutio/client/workshop'
import { FloatingButton, PlusIcon } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useWorkshopCommand } from '../hooks/use-authoring'

/** Bouton flottant de l'onglet Création : crée un brouillon vide et l'ouvre sur Mon sujet. */
export function CreateTopicButton() {
  const t = useT()
  const createTopic = useCreateTopic()
  const create = useWorkshopCommand({ error: 'workshop.createError' })
  const submit = () => {
    let topicId = ''
    create.run(
      async () => {
        topicId = (await createTopic.mutateAsync({})).topicId
      },
      () => router.push({ pathname: '/workshop/[id]', params: { id: topicId } }),
    )
  }
  return (
    <FloatingButton icon={PlusIcon} loading={create.pending} onPress={submit}>
      {t('workshop.create')}
    </FloatingButton>
  )
}
