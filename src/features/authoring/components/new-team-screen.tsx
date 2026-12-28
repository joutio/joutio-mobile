import { MIN_SEARCH_LENGTH, useProfileScreen, useSearchScreen } from '@joutio/client/player'
import { useNewTopic, workshopTopicName, type TeamMemberItem } from '@joutio/client/workshop'
import { useState } from 'react'
import { toast } from '@/design-system'
import { errorText } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { useCreationQuota } from '../hooks/use-authoring'
import { TeamView } from './team-view'

/** L'équipe d'un sujet pas encore enregistré : les invitations partent avec lui. */
export function NewTeamScreen() {
  const t = useT()
  const language = useLanguage()
  const names = useNewTopic((state) => state.names)
  const invited = useNewTopic((state) => state.members)
  const saveMember = useNewTopic((state) => state.saveMember)
  const removeMember = useNewTopic((state) => state.removeMember)
  const me = useProfileScreen().data?.player
  const premium = useCreationQuota()?.premium === true
  const [query, setQuery] = useState('')
  const q = useDebounced(query.trim(), 250)
  const search = useSearchScreen(q)
  const members: TeamMemberItem[] = [...(me ? [{ player: me, role: 'CREATOR' as const }] : []), ...invited]
  const taken = new Set(members.map((member) => member.player.playerId))
  const searched = q.length >= MIN_SEARCH_LENGTH
  return (
    <TeamView
      name={workshopTopicName(names, language, t)}
      members={members}
      loading={!me}
      canManage
      canInvite={premium}
      // Un administrateur doit être Premium.
      canSwitchRole={(member) => member.role === 'ADMIN' || member.player.premium}
      onSwitchRole={(member, done) => {
        saveMember(member.player, member.role === 'ADMIN' ? 'WRITER' : 'ADMIN')
        done()
      }}
      onRemove={(member) => removeMember(member.player.playerId)}
      query={query}
      onQueryChange={setQuery}
      found={searched ? search.data?.players.filter((row) => !taken.has(row.player.playerId)) : undefined}
      searching={searched && search.isPending}
      searchFailure={search.isError ? errorText(search.error) : undefined}
      onInvite={(player, done) => {
        saveMember(player, 'WRITER')
        done()
        toast.success(t('workshop.memberLater', { name: player.pseudonym }))
      }}
    />
  )
}
