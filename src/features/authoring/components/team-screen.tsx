import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  ScreenHeadSpacer,
  SearchField,
  FloatingButton,
  ListGroup,
  ListRow,
  MobileSheet,
  PlayerRow,
  Screen,
  Skeleton,
  TabScrollView,
  useFloatingClearance,
  TabsScrollView,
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
import { errorText } from '@/lib/errors'

const PAGE = { flexGrow: 1, paddingHorizontal: tokens.space[5], paddingTop: tokens.space[1], paddingBottom: tokens.space[8] }

/** Un joueur à inviter ; un compte suspendu n'est pas proposé. */
function CandidateRow({
  player,
  last,
  loading,
  disabled,
  onPick,
}: {
  player: PlayerCard
  last: boolean
  loading: boolean
  disabled: boolean
  onPick: () => void
}) {
  if (player.suspended) return null
  return (
    <PlayerRow
      name={player.pseudonym}
      premium={player.premium}
      chevron
      last={last}
      loading={loading}
      disabled={disabled}
      src={playerAvatar(player)}
      onPress={onPick}
    />
  )
}

/**
 * Équipe (`creation.md` § 1, `TeamScreen`) : onglets Administrateurs et Rédacteurs, bouton flottant sur le second. Le créateur n'est pas modifiable ; une ligne
 * ouvre une feuille (changer le rôle, retirer après confirmation). Inviter cherche parmi les joueurs hors de l'équipe
 * (`TeamCandidatesScreen`) ; sans équipe Premium, la feuille Premium s'ouvre.
 */
export function TeamScreen() {
  const t = useT()
  const floatingClearance = useFloatingClearance()
  const { id, name: topicName } = useLocalSearchParams<{ id: string; name?: string }>()
  const team = useTeamScreen(id)
  const showPremium = usePremiumSheet((state) => state.show)
  const addMember = useAddTopicMember()
  const updateRole = useUpdateTopicMemberRole()
  const removeMember = useRemoveTopicMember()
  const change = useWorkshopCommand({ error: 'workshop.teamError' })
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
      scroll={false}
      title={t('workshop.team')}
      back={name}
      onBack={() => router.back()}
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
            {candidates.isError && <Text>{errorText(candidates.error)}</Text>}
            {candidates.isPending && (
              <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[3] }}>
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} shape="row" style={{ height: 64 }} />
                ))}
              </View>
            )}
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
    >
      {/* Hors des onglets, la place du grand titre se réserve ici. */}
      {(team.isPending || team.isError) && <ScreenHeadSpacer />}
      {team.isPending ? (
        <View accessibilityLabel={t('home.loading')} style={[PAGE, { gap: tokens.space[3] }]}>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} shape="row" style={{ height: 64 }} />
          ))}
        </View>
      ) : team.isError ? (
        <EmptyState
          icon={UserPlusIcon}
          title={t('workshop.teamUnavailable')}
          description={errorText(team.error)}
          action={<Button onPress={() => void team.refetch()}>{t('callback.retry')}</Button>}
        />
      ) : (
        <TabsScrollView
          label={t('workshop.team')}
          floating={(tab) =>
            tab === 'WRITER' && manage ? (
              <FloatingButton icon={UserPlusIcon} onPress={() => (addMembers ? setAdding(true) : showPremium('team'))}>
                {t('workshop.invite')}
              </FloatingButton>
            ) : null
          }
          pages={(['ADMIN', 'WRITER'] as const).map((role) => {
            const members = (team.data?.members ?? []).filter((member) => (member.role === 'WRITER') === (role === 'WRITER'))
            return {
              value: role,
              label: t('common.labelCount', { label: t(role === 'ADMIN' ? 'workshop.admins' : 'workshop.writers'), count: members.length }),
              content: (
                <TabScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={role === 'WRITER' && manage ? [PAGE, { paddingBottom: floatingClearance }] : PAGE}
                >
                  {members.length > 0 ? (
                    <View style={{ gap: tokens.space[4] }}>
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
                      <Text variant="caption" color="muted">
                        {t('mobile.authoring.rolesText')}
                      </Text>
                      {role === 'ADMIN' && (
                        <Text variant="caption" color="muted">
                          {t('mobile.authoring.adminPremiumText')}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <EmptyState icon={UserPlusIcon} title={t('workshop.noWriter')} description={t('workshop.noWriterText')} />
                  )}
                </TabScrollView>
              ),
            }
          })}
        />
      )}
    </Screen>
  )
}
