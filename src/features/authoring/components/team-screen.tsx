import { useAddTopicMember, useRemoveTopicMember, useTeamCandidatesScreen, useTeamScreen, useUpdateTopicMemberRole } from '@joutio/client/workshop'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { errorText } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { useWorkshopCommand } from '../hooks/use-authoring'
import { TeamView } from './team-view'

/**
 * L'équipe d'un sujet (`TeamScreen`). Inviter cherche parmi les joueurs hors de l'équipe (`TeamCandidatesScreen`) ;
 * sans équipe Premium, la feuille Premium s'ouvre.
 */
export function TeamScreen() {
  const t = useT()
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>()
  const team = useTeamScreen(id)
  const addMember = useAddTopicMember()
  const updateRole = useUpdateTopicMemberRole()
  const removeMember = useRemoveTopicMember()
  const change = useWorkshopCommand({ error: 'workshop.teamError' })
  const [query, setQuery] = useState('')
  const q = useDebounced(query.trim(), 250)
  const candidates = useTeamCandidatesScreen(id, q)
  const actions = team.data?.actions ?? []
  return (
    <TeamView
      name={name || t('pending.topic')}
      members={team.data?.members ?? []}
      loading={team.isPending}
      failure={team.isError ? { message: errorText(team.error), retry: () => void team.refetch() } : undefined}
      canManage={actions.includes('MANAGE_TEAM')}
      canInvite={actions.includes('ADD_MEMBERS')}
      busy={change.pending}
      changingRole={updateRole.isPending}
      canSwitchRole={() => actions.includes('ADD_MEMBERS')}
      onSwitchRole={(member, done) => {
        const role = member.role === 'ADMIN' ? 'WRITER' : 'ADMIN'
        change.run(() => updateRole.mutateAsync({ path: { topicId: id, memberId: member.player.playerId }, body: { role } }), done)
      }}
      onRemove={(member) => change.confirm(() => removeMember.mutateAsync({ path: { topicId: id, memberId: member.player.playerId } }))}
      query={query}
      onQueryChange={setQuery}
      found={q === '' ? undefined : candidates.data?.players}
      searching={q !== '' && candidates.isPending}
      searchFailure={candidates.isError ? errorText(candidates.error) : undefined}
      invitingId={addMember.isPending ? addMember.variables?.body.playerId : undefined}
      onInvite={(player, done) => change.run(() => addMember.mutateAsync({ path: { topicId: id }, body: { playerId: player.playerId, role: 'WRITER' } }), done)}
    />
  )
}
