import type { OwnQuestionsItem, TeamMemberItem } from '@joutio/client/workshop'
import { View } from 'react-native'
import { ListGroup, ListRow, PlayerRow, SectionHeader, tokens } from '@/design-system'
import { useOpenPlayer } from '@/features/me'
import { router } from '@/shared/navigation/router'
import { playerAvatar } from '@/shared/utils/avatar'
import { useT } from '@/lib/i18n'
import { StatusIcon } from './question-status-icon'

const ROLE_KEY = { CREATOR: 'workshop.creator', ADMIN: 'workshop.roleAdmin', WRITER: 'workshop.roleWriter' } as const

/** Le sort des questions du rédacteur ; chaque ligne ouvre la liste filtrée sur ce statut. */
export function OwnQuestions({ topicId, name, own }: { topicId: string; name: string; own: OwnQuestionsItem }) {
  const t = useT()
  const rows = [
    { status: 'PENDING', label: 'workshop.myPending', count: own.pending },
    { status: 'APPROVED', label: 'workshop.myApproved', count: own.approved },
    { status: 'REJECTED', label: 'workshop.myRejected', count: own.rejected },
  ] as const

  return (
    <View style={{ gap: tokens.space[3] }}>
      <SectionHeader title={t('workshop.myQuestions')} />
      <ListGroup surface="surface">
        {rows.map((row, index) => (
          <ListRow
            key={row.status}
            leading={<StatusIcon status={row.status} />}
            label={t(row.label)}
            control="chevron"
            value={String(row.count)}
            onPress={() => router.push({ pathname: '/workshop/[id]/questions', params: { id: topicId, name, status: row.status } })}
            last={index === rows.length - 1}
          />
        ))}
      </ListGroup>
    </View>
  )
}

/** L'équipe vue par un rédacteur, en lecture seule, dans l'ordre servi : créateur, administrateurs, rédacteurs. */
export function WriterTeam({ members }: { members: readonly TeamMemberItem[] }) {
  const t = useT()
  const openPlayer = useOpenPlayer()

  return (
    <View style={{ gap: tokens.space[3] }}>
      <SectionHeader title={t('workshop.team')} />
      <ListGroup surface="surface">
        {members.map((member, index) => (
          <PlayerRow
            key={member.player.playerId}
            name={member.player.pseudonym}
            premium={member.player.premium}
            src={playerAvatar(member.player)}
            sub={t(ROLE_KEY[member.role])}
            chevron
            onPress={openPlayer(member.player.playerId)}
            last={index === members.length - 1}
          />
        ))}
      </ListGroup>
    </View>
  )
}
