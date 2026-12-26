import { useLeaveTopic } from '@joutio/client/workshop'
import { Button, showDialog, SignOutIcon } from '@/design-system'
import { router } from '@/shared/navigation/router'
import { useT } from '@/lib/i18n'
import { useWorkshopCommand } from '../hooks/use-authoring'

/** Quitter l'équipe (`LEAVE`), après confirmation, puis retour à Mes sujets. */
export function LeaveTopicButton({ topicId, name }: { topicId: string; name: string }) {
  const t = useT()
  const leaveTopic = useLeaveTopic()
  const command = useWorkshopCommand({ success: 'workshop.left', error: 'workshop.leaveError' })
  const confirm = () =>
    showDialog({
      title: t('workshop.leaveTitle', { name }),
      message: t('workshop.leaveText'),
      tone: 'danger',
      icon: SignOutIcon,
      actions: [
        {
          label: t('workshop.leaveConfirm'),
          tone: 'destructive',
          onPress: () => command.leave(() => leaveTopic.mutateAsync({ path: { topicId } }), router.back),
        },
        { label: t('topic.cancel'), variant: 'plain' },
      ],
    })

  return (
    <Button full variant="plain" tone="destructive" icon={SignOutIcon} loading={command.pending} onPress={confirm}>
      {t('workshop.leave')}
    </Button>
  )
}
