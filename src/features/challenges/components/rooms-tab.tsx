import type { RoomItem } from '@joutio/client/game'
import { playerName } from '@joutio/client/player'
import { router } from '@/shared/navigation/router'
import { View } from 'react-native'
import { Button, DoorOpenIcon, EmptyState, ListGroup, ListRow, SectionHeader, SwordIcon, TabScrollView, tokens, useFloatingClearance } from '@/design-system'
import { useT } from '@/lib/i18n'
import type { ChallengeList } from '../hooks/use-challenge-list'
import { duration } from '../lib/duration'

const PAGE = { flexGrow: 1, gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }

const openRoom = (roomId: string) => router.push({ pathname: '/room/[roomId]', params: { roomId } })

/** Un salon qui attend les joueurs : ouvre le salon. */
function RoomRow({ room, last, now }: { room: RoomItem; last: boolean; now: number }) {
  const t = useT()
  const opponent = room.opponent ? t('challenges.roomWith', { name: playerName(room.opponent, t) }) : t('challenges.roomWaiting')
  const who = room.origin === 'REMATCH' ? `${t('result.rematch')} · ${opponent}` : opponent
  return (
    <ListRow
      icon={room.origin === 'SHARED' ? DoorOpenIcon : SwordIcon}
      label={room.topic.name}
      sub={t('challenges.roomSub', { who, duration: duration(Date.parse(room.expiresAt) - now) })}
      control="chevron"
      onPress={() => openRoom(room.roomId)}
      last={last}
    />
  )
}

/** Onglet Salons de Social (`social.md` § Salons) : défis acceptés (défi ou revanche), puis salons privés. */
export function RoomsTab({ list: { challengeRooms, sharedRooms, now }, creating, onCreate }: { list: ChallengeList; creating: boolean; onCreate: () => void }) {
  const t = useT()
  const clearance = useFloatingClearance()
  const sections = [
    ['challenges.acceptedChallenges', challengeRooms],
    ['challenges.privateRooms', sharedRooms],
  ] as const
  return (
    <TabScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[PAGE, { paddingBottom: clearance }]}>
      {challengeRooms.length + sharedRooms.length === 0 && (
        <EmptyState
          icon={DoorOpenIcon}
          title={t('challenges.noRoom')}
          description={t('challenges.noRoomText')}
          action={
            <Button full loading={creating} onPress={onCreate}>
              {t('challenges.createRoom')}
            </Button>
          }
        />
      )}
      {sections.map(
        ([title, rooms]) =>
          rooms.length > 0 && (
            <View key={title} style={{ gap: tokens.space[4] }}>
              <SectionHeader title={t(title)} />
              <ListGroup surface="surface">
                {rooms.map((room, index) => (
                  <RoomRow key={room.roomId} room={room} last={index === rooms.length - 1} now={now} />
                ))}
              </ListGroup>
            </View>
          ),
      )}
    </TabScrollView>
  )
}
