import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  SearchField,
  IconButton,
  ListGroup,
  ListRow,
  MobileSheet,
  MobileTopBar,
  PlayerRow,
  Screen,
  SectionHeader,
  ShieldCheckIcon,
  showDialog,
  Text,
  tokens,
  TrashIcon,
  UserPlusIcon,
} from '@/design-system'
import type { PlayerCard } from '@joutio/client/player'
import {
  useAddTopicMember,
  useRemoveTopicMember,
  useTeamCandidatesScreen,
  useTeamScreen,
  useUpdateTopicMemberRole,
  type TeamMemberItem,
} from '@joutio/client/workshop'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { playerAvatar } from '@/shared/utils/avatar'
import { useWorkshopCommand } from '../hooks/use-authoring'
import { useT } from '@/lib/i18n'

/** Un joueur à inviter ; un compte suspendu n'est pas proposé. */
function CandidateRow({ player, last, loading, disabled, onPick }: { player: PlayerCard; last: boolean; loading: boolean; disabled: boolean; onPick: () => void }) {
  if (player.suspended) return null
  return <PlayerRow name={player.pseudonym} premium={player.premium} chevron last={last} loading={loading} disabled={disabled} src={playerAvatar(player)} onPress={onPick} />
}

/**
 * Équipe (`creation.md` § 1, `TeamScreen`) : administrateurs et rédacteurs. Le créateur n'est pas modifiable ; une ligne
 * ouvre une feuille (changer le rôle, retirer après confirmation). Inviter cherche parmi les joueurs hors de l'équipe
 * (`TeamCandidatesScreen`) ; sans équipe Premium, la feuille Premium s'ouvre.
 */
export function TeamScreen() {
  const t = useT()
  const { id, name: topicName } = useLocalSearchParams<{ id: string; name?: string }>()
  const team = useTeamScreen(id)
  const showPremium = usePremiumSheet((state) => state.show)
  const addMember = useAddTopicMember()
  const updateRole = useUpdateTopicMemberRole()
  const removeMember = useRemoveTopicMember()
  const change = useWorkshopCommand({ error: 'workshop.teamError', description: 'workshop.teamErrorText' })
  const [selected, setSelected] = useState<TeamMemberItem>()
  const [adding, setAdding] = useState(false)
  const [query, setQuery] = useState('')
  const q = useDebounced(query.trim(), 250)
  const candidates = useTeamCandidatesScreen(id, q)
  const actions = team.data?.actions ?? []
  const manage = actions.includes('MANAGE_TEAM')
  const addMembers = actions.includes('ADD_MEMBERS')
  const name = topicName || t('pending.topic')
  const found = candidates.data?.players ?? []
  const remove = (member: TeamMemberItem) =>
    showDialog({
      title: t('workshop.removeTitle', { name: member.player.pseudonym }),
      message: t('mobile.authoring.removeText'),
      actions: [
        {
          label: t('workshop.remove'),
          variant: 'tinted',
          tone: 'destructive',
          onPress: () => change.confirm(() => removeMember.mutateAsync({ path: { topicId: id, memberId: member.player.playerId } })),
        },
        { label: t('topic.cancel'), variant: 'plain' },
      ],
    })
  return (
    <Screen
      header={
        <MobileTopBar
          variant="inline"
          title={t('workshop.team')}
          back={name}
          onBack={() => router.back()}
          right={
            manage ? (
              <IconButton
                icon={UserPlusIcon}
                label={t('workshop.invite')}
                variant="plain"
                tone="accent"
                onPress={() => (addMembers ? setAdding(true) : showPremium('team'))}
              />
            ) : undefined
          }
        />
      }
      overlay={
        <>
          <MobileSheet open={Boolean(selected)} title={selected?.player.pseudonym ?? ''} onClose={() => setSelected(undefined)}>
            {selected && (
              <ListGroup>
                {addMembers && (
                  <ListRow
                    icon={ShieldCheckIcon}
                    label={selected.role === 'ADMIN' ? t('workshop.makeWriter') : t('mobile.authoring.makeAdmin')}
                    control="none"
                    loading={updateRole.isPending}
                    disabled={change.pending}
                    onPress={() => {
                      const role = selected.role === 'ADMIN' ? 'WRITER' : 'ADMIN'
                      change.run(
                        () => updateRole.mutateAsync({ path: { topicId: id, memberId: selected.player.playerId }, body: { role } }),
                        () => setSelected(undefined),
                      )
                    }}
                  />
                )}
                <ListRow
                  icon={TrashIcon}
                  label={t('mobile.authoring.removeFromTeam')}
                  destructive
                  control="none"
                  onPress={() => {
                    remove(selected)
                    setSelected(undefined)
                  }}
                  last
                />
              </ListGroup>
            )}
          </MobileSheet>
          <MobileSheet
            open={adding}
            title={t('workshop.invite')}
            subtitle={name}
            tall
            onClose={() => setAdding(false)}
            // Recherche collée en haut, hors de la liste : les lignes défilent dessous sans la chevaucher.
            stickyHeader={<SearchField label={t('play.searchPlayer')} value={query} onChange={setQuery} placeholder={t('play.searchPlayer')} />}
          >
            {candidates.isError && <Text>{t('mobile.authoring.searchFailed')}</Text>}
            {found.length > 0 && (
              <ListGroup>
                {found.map(({ player }, index) => (
                  <CandidateRow
                    key={player.playerId}
                    player={player}
                    last={index === found.length - 1}
                    loading={addMember.isPending && addMember.variables?.body.playerId === player.playerId}
                    disabled={change.pending}
                    onPick={() =>
                      change.run(
                        () => addMember.mutateAsync({ path: { topicId: id }, body: { playerId: player.playerId, role: 'WRITER' } }),
                        () => setAdding(false),
                      )
                    }
                  />
                ))}
              </ListGroup>
            )}
            {q !== '' && candidates.data && found.length === 0 && (
              <EmptyState icon={UserPlusIcon} title={t('play.noPlayerTitle')} description={t('play.noPlayerText')} />
            )}
          </MobileSheet>
        </>
      }
      contentStyle={{ paddingHorizontal: tokens.space[5], paddingTop: tokens.space[1], paddingBottom: tokens.space[8], gap: tokens.space[6] }}
    >
      {team.isPending ? (
        <Text>{t('mobile.authoring.teamLoading')}</Text>
      ) : team.isError ? (
        <EmptyState
          icon={UserPlusIcon}
          title={t('workshop.teamUnavailable')}
          action={<Button onPress={() => void team.refetch()}>{t('callback.retry')}</Button>}
        />
      ) : (
        <>
          {(['ADMIN', 'WRITER'] as const).map((role) => {
            const members = (team.data?.members ?? []).filter((member) =>
              role === 'ADMIN' ? member.role === 'CREATOR' || member.role === 'ADMIN' : member.role === 'WRITER',
            )
            return (
              <View key={role} style={{ gap: tokens.space[3] }}>
                <SectionHeader title={t('common.labelCount', { label: t(role === 'ADMIN' ? 'workshop.admins' : 'workshop.writers'), count: members.length })} />
                {members.length > 0 && (
                  <ListGroup surface="surface">
                    {members.map((member, index) => (
                      <PlayerRow
                        key={member.player.playerId}
                        name={member.player.pseudonym}
                        premium={member.player.premium}
                        src={playerAvatar(member.player)}
                        sub={
                          member.role === 'CREATOR'
                            ? t('workshop.creator')
                            : member.role === 'ADMIN' && !member.player.premium
                              ? t('mobile.authoring.editorPremium')
                              : undefined
                        }
                        chevron={member.role !== 'CREATOR' && manage}
                        last={index === members.length - 1}
                        disabled={change.pending}
                        onPress={member.role !== 'CREATOR' && manage ? () => setSelected(member) : undefined}
                      />
                    ))}
                  </ListGroup>
                )}
              </View>
            )
          })}
          <Text variant="caption" color="muted">
            {t('mobile.authoring.rolesText')}
          </Text>
          <Text variant="caption" color="muted">
            {t('mobile.authoring.adminPremiumText')}
          </Text>
        </>
      )}
    </Screen>
  )
}
