import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  LargeTitleSpacer,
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
import type { PlayerCard, PlayerRowItem } from '@joutio/client/player'
import type { TeamMemberItem } from '@joutio/client/workshop'
import { usePremiumSheet } from '@/features/premium/premium-store'
import { playerAvatar } from '@/shared/utils/avatar'
import { useT } from '@/lib/i18n'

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

export interface TeamViewProps {
  /** Le nom du sujet : retour, et sous-titre de la feuille d'invitation. */
  name: string
  members: readonly TeamMemberItem[]
  loading?: boolean
  /** La lecture de l'équipe a échoué. */
  failure?: { message: string; retry: () => void }
  /** Changer un rôle et retirer. */
  canManage: boolean
  /** Inviter ; sinon le bouton ouvre la feuille Premium. */
  canInvite: boolean
  busy?: boolean
  changingRole?: boolean
  /** Peut-on donner l'autre rôle à ce membre ? */
  canSwitchRole: (member: TeamMemberItem) => boolean
  onSwitchRole: (member: TeamMemberItem, done: () => void) => void
  onRemove: (member: TeamMemberItem) => unknown
  query: string
  onQueryChange: (query: string) => void
  /** Les joueurs trouvés ; `undefined` tant que rien n'est cherché ou lu. */
  found: readonly PlayerRowItem[] | undefined
  searching?: boolean
  searchFailure?: string
  invitingId?: string
  onInvite: (player: PlayerCard, done: () => void) => void
}

/**
 * Équipe (`creation.md` § 1) : onglets Administrateurs et Rédacteurs, bouton flottant sur le second. Le créateur n'est
 * pas modifiable ; une ligne ouvre une feuille (changer le rôle, retirer après confirmation).
 */
export function TeamView({
  name,
  members: team,
  loading = false,
  failure,
  canManage,
  canInvite,
  busy = false,
  changingRole = false,
  canSwitchRole,
  onSwitchRole,
  onRemove,
  query,
  onQueryChange,
  found,
  searching = false,
  searchFailure,
  invitingId,
  onInvite,
}: TeamViewProps) {
  const t = useT()
  const floatingClearance = useFloatingClearance()
  const showPremium = usePremiumSheet((state) => state.show)
  const [selected, setSelected] = useState<TeamMemberItem>()
  const [adding, setAdding] = useState(false)
  const remove = (member: TeamMemberItem) =>
    showDialog({
      title: t('workshop.removeTitle', { name: member.player.pseudonym }),
      message: t('mobile.authoring.removeText'),
      actions: [
        { label: t('workshop.remove'), variant: 'tinted', tone: 'destructive', onPress: () => onRemove(member) },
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
                {canSwitchRole(selected) && (
                  <ListRow
                    icon={ShieldCheckIcon}
                    label={selected.role === 'ADMIN' ? t('workshop.makeWriter') : t('mobile.authoring.makeAdmin')}
                    control="none"
                    loading={changingRole}
                    disabled={busy}
                    onPress={() => onSwitchRole(selected, () => setSelected(undefined))}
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
            stickyHeader={<SearchField label={t('play.searchPlayer')} value={query} onChange={onQueryChange} placeholder={t('play.searchPlayer')} />}
          >
            {searchFailure && <Text>{searchFailure}</Text>}
            {searching && (
              <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[3] }}>
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} shape="row" style={{ height: 64 }} />
                ))}
              </View>
            )}
            {found && found.length > 0 && (
              <ListGroup>
                {found.map(({ player }, index) => (
                  <CandidateRow
                    key={player.playerId}
                    player={player}
                    last={index === found.length - 1}
                    loading={invitingId === player.playerId}
                    disabled={busy}
                    onPick={() => onInvite(player, () => setAdding(false))}
                  />
                ))}
              </ListGroup>
            )}
            {found && found.length === 0 && (
              <EmptyState icon={UserPlusIcon} title={t('play.noPlayerTitle')} description={t('play.noPlayerText')} />
            )}
          </MobileSheet>
        </>
      }
    >
      {/* Hors des onglets, la place du grand titre se réserve ici. */}
      {(loading || failure) && <LargeTitleSpacer />}
      {loading ? (
        <View accessibilityLabel={t('home.loading')} style={[PAGE, { gap: tokens.space[3] }]}>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} shape="row" style={{ height: 64 }} />
          ))}
        </View>
      ) : failure ? (
        <EmptyState
          icon={UserPlusIcon}
          title={t('workshop.teamUnavailable')}
          description={failure.message}
          action={<Button onPress={failure.retry}>{t('callback.retry')}</Button>}
        />
      ) : (
        <TabsScrollView
          label={t('workshop.team')}
          floating={(tab) =>
            tab === 'WRITER' && canManage ? (
              <FloatingButton icon={UserPlusIcon} onPress={() => {
                  if (!canInvite) return showPremium('team')
                  onQueryChange('')
                  setAdding(true)
                }}>
                {t('workshop.invite')}
              </FloatingButton>
            ) : null
          }
          pages={(['ADMIN', 'WRITER'] as const).map((role) => {
            const members = team.filter((member) => (member.role === 'WRITER') === (role === 'WRITER'))
            return {
              value: role,
              label: t('common.labelCount', { label: t(role === 'ADMIN' ? 'workshop.admins' : 'workshop.writers'), count: members.length }),
              content: (
                <TabScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={role === 'WRITER' && canManage ? [PAGE, { paddingBottom: floatingClearance }] : PAGE}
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
                            chevron={member.role !== 'CREATOR' && canManage}
                            last={index === members.length - 1}
                            disabled={busy}
                            onPress={member.role !== 'CREATOR' && canManage ? () => setSelected(member) : undefined}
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
