import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  FeedFooter,
  GlobeHemisphereWestIcon,
  LinkIcon,
  ListGroup,
  ListRow,
  MobileSheet,
  PlayerRow,
  RadioGroup,
  RobotIcon,
  Segmented,
  Skeleton,
  Text,
  tokens,
  UserPlusIcon,
  UsersThreeIcon,
  type CategoryCode,
  type Icon,
} from '@/design-system'
import type { BotDifficulty } from '@joutio/client/game'
import { contentOfPages } from '@joutio/client/core'
import { useSocialScreen, type PlayerRowItem, type SocialTab } from '@joutio/client/player'
import {
  useBotDifficulty,
  useChallengePlayer,
  useCreatePrivateRoom,
  useStartMatchmaking,
  useStartTraining,
  type PlayTopic,
} from '@/features/play/hooks/use-play'
import { presenceOf, presenceSub } from '@/features/social/lib/presence'
import { t, useT } from '@/lib/i18n'
import { playerAvatar } from '@/shared/utils/avatar'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'

type Step = 'modes' | 'training' | 'player'
type Mode = 'world' | 'training' | 'room' | 'player'

const MODES = (): { value: Mode; icon: Icon; label: string; sub: string }[] => [
  { value: 'world', icon: GlobeHemisphereWestIcon, label: t('play.modeWorld'), sub: t('mobile.duel.worldSub') },
  { value: 'player', icon: UserPlusIcon, label: t('play.modePlayer'), sub: t('play.modePlayerSub') },
  { value: 'training', icon: RobotIcon, label: t('play.modeTraining'), sub: t('play.modeTrainingSub') },
  { value: 'room', icon: LinkIcon, label: t('play.modeRoom'), sub: t('play.modeRoomSub') },
]

const LEVELS = (): { value: BotDifficulty; label: string; sub: string }[] => [
  { value: 'EASY', label: t('play.levelEasy'), sub: t('mobile.duel.easySub') },
  { value: 'NORMAL', label: t('play.levelNormal'), sub: t('play.levelNormalSub') },
  { value: 'HARD', label: t('play.levelHard'), sub: t('mobile.duel.hardSub') },
]

const CONTACTS = () =>
  [
    { value: 'FOLLOWING', label: t('play.following') },
    { value: 'FOLLOWERS', label: t('play.followers') },
  ] as const

/** Un contact de la feuille ; le toucher envoie le défi. */
function PickerRow({
  row: { player, presence },
  last,
  loading,
  disabled,
  onPick,
}: {
  row: PlayerRowItem
  last: boolean
  loading: boolean
  disabled: boolean
  onPick: () => void
}) {
  return (
    <PlayerRow
      loading={loading}
      disabled={disabled}
      name={player.pseudonym}
      premium={player.premium}
      src={playerAvatar(player)}
      presence={presenceOf(presence)}
      sub={presenceSub(presence)}
      chevron
      last={last}
      onPress={onPick}
    />
  )
}

/** « Qui veux-tu défier ? » : abonnements et abonnés, grande feuille paginée au geste (`loadMore`). */
export function ContactPickerSheet({
  open,
  onClose,
  subtitle,
  sendingTo,
  onPick,
}: {
  open: boolean
  onClose: () => void
  subtitle?: string
  /** Contact dont le défi part : sa ligne charge, les autres sont désactivées. */
  sendingTo?: string
  onPick: (player: PlayerRowItem['player']) => void
}) {
  const t = useT()
  const [contacts, setContacts] = useState<SocialTab>('FOLLOWING')
  // La lecture attend que la feuille soit arrivée : l'animation passe avant le réseau.
  const [presented, setPresented] = useState(false)
  const list = useSocialScreen(contacts, { enabled: presented })
  const players = contentOfPages(list.data?.pages, (page) => page.players)
  const paged = pagedQuery(list)

  return (
    <MobileSheet open={open} onClose={onClose} title={t('play.playerTitle')} subtitle={subtitle} tall onDidPresent={() => setPresented(true)} onDismissed={() => setPresented(false)} loadMore={loadMoreOptions(paged)}>
      <View style={{ gap: tokens.space[4] }}>
        <Segmented label={t('play.contacts')} options={CONTACTS()} value={contacts} onChange={setContacts} />
        {list.isPending ? (
          <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[3] }}>
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} shape="row" style={{ height: 64 }} />
            ))}
          </View>
        ) : players.length === 0 ? (
          <EmptyState
            icon={UsersThreeIcon}
            title={contacts === 'FOLLOWING' ? t('social.followingEmptyTitle') : t('mobile.duel.noFollower')}
            description={t('mobile.duel.contactsOnly')}
          />
        ) : (
          <>
            <ListGroup>
              {players.map((row, index) => (
                <PickerRow
                  key={row.player.playerId}
                  row={row}
                  loading={sendingTo === row.player.playerId}
                  disabled={sendingTo !== undefined}
                  last={index === players.length - 1}
                  onPick={() => onPick(row.player)}
                />
              ))}
            </ListGroup>
            <FeedFooter {...feedFooterProps(paged)} endLabel={t('play.playersEnd')} />
          </>
        )}
      </View>
    </MobileSheet>
  )
}

/** Adversaire d'un duel sur ce sujet, puis envoi du défi (aussi utilisé par le matchmaking). */
export function PlayerPickerSheet({ open, onClose, topic, onSent }: { open: boolean; onClose: () => void; topic: PlayTopic; onSent: () => void }) {
  const challenge = useChallengePlayer()
  return (
    <ContactPickerSheet
      open={open}
      onClose={onClose}
      subtitle={topic.name}
      sendingTo={challenge.opponentId}
      onPick={(opponent) => {
        if (!challenge.isPending) challenge.mutate({ topic, opponent }, { onSuccess: onSent, onLeave: onSent })
      }}
    />
  )
}

/**
 * « Quelle difficulté ? » (`lancer-partie.md` § 1) : partagée par « Lancer un duel » et la recherche sans adversaire.
 * La difficulté choisie reste en mémoire sur l'appareil.
 */
export function BotLevelSheet({ open, onClose, topicName, pending, onStart }: { open: boolean; onClose: () => void; topicName: string; pending?: boolean; onStart: () => void }) {
  const t = useT()
  const { difficulty, set: setDifficulty } = useBotDifficulty()
  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      title={t('play.levelTitle')}
      subtitle={topicName}
      footer={
        <Button full loading={pending} onPress={onStart}>
          {t('play.startTraining')}
        </Button>
      }
    >
      <View style={{ gap: tokens.space[4] }}>
        <ListGroup>
          <RadioGroup label={t('play.level')}>
            {LEVELS().map((level, index) => (
              <ListRow
                key={level.value}
                icon={RobotIcon}
                label={level.label}
                sub={level.sub}
                control="radio"
                on={difficulty === level.value}
                onToggle={() => setDifficulty(level.value)}
                last={index === LEVELS().length - 1}
              />
            ))}
          </RadioGroup>
        </ListGroup>
        <Text variant="caption" color="muted" align="center">
          {t('play.noXp')}
        </Text>
      </View>
    </MobileSheet>
  )
}

/**
 * « Lancer un duel » (`lancer-partie.md` § 1) : les quatre modes. Difficulté et adversaire s'ouvrent dans une feuille
 * empilée sur celle des modes ; la fermer ramène aux modes. La difficulté reste en mémoire sur l'appareil.
 */
export function DuelSheet({ open, onClose, topic }: { open: boolean; onClose: () => void; topic: PlayTopic & { category: CategoryCode } }) {
  const t = useT()
  const [step, setStep] = useState<Step>('modes')
  const difficulty = useBotDifficulty((state) => state.difficulty)
  const training = useStartTraining()
  const matchmaking = useStartMatchmaking()
  const room = useCreatePrivateRoom()

  const close = () => {
    setStep('modes')
    onClose()
  }
  const choose = (mode: Mode) => {
    if (mode === 'training') return setStep('training')
    if (mode === 'player') return setStep('player')
    if (mode === 'world') matchmaking.mutate(topic.topicId, { intro: { name: topic.name, category: topic.category }, onSuccess: close })
    else room.mutate(topic.topicId, { onSuccess: close, onLeave: close })
  }
  const busy = matchmaking.isPending || room.isPending

  return (
    <>
      <MobileSheet open={open} onClose={close} title={t('topic.duel')} subtitle={topic.name}>
        <ListGroup>
          {MODES().map((mode, index) => (
            <ListRow
              key={mode.value}
              icon={mode.icon}
              label={mode.label}
              sub={mode.sub}
              control="chevron"
              loading={(mode.value === 'world' && matchmaking.isPending) || (mode.value === 'room' && room.isPending)}
              disabled={busy}
              last={index === MODES().length - 1}
              onPress={() => choose(mode.value)}
            />
          ))}
        </ListGroup>
      </MobileSheet>
      <BotLevelSheet
        open={open && step === 'training'}
        onClose={() => setStep('modes')}
        topicName={topic.name}
        pending={training.isPending}
        onStart={() => training.mutate({ topicId: topic.topicId, difficulty }, { onSuccess: close })}
      />
      <PlayerPickerSheet open={open && step === 'player'} onClose={() => setStep('modes')} topic={topic} onSent={close} />
    </>
  )
}
