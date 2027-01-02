import { ALERT_DURATIONS } from '@joutio/client/home'
import { useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import {
  BellIcon,
  BellSlashIcon,
  DiceFiveIcon,
  EyeIcon,
  EyeSlashIcon,
  ListGroup,
  ListRow,
  Notice,
  RadioGroup,
  Screen,
  SectionHeader,
  Text,
  tokens,
} from '@/design-system'
import { usePushPermission } from '@/features/notifications/hooks/use-push-permission'
import { TopicPickerSheet } from '@/features/topics/components/topic-picker-sheet'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useMyQuickMatch, type MyQuickMatch } from '../hooks/use-my-quick-match'
import { PlayerSeekerCard } from './player-seeker-card'

export interface QuickPlayPageParams {
  /** L'écran où le retour ramène ; par défaut, Jouer. */
  backLabel?: string
  [key: string]: string | undefined
}

/** Gabarit des pages de réglage de Jouer. */
function Page({ title, overlay, children }: { title: string; overlay?: ReactNode; children: ReactNode }) {
  const t = useT()
  const { backLabel } = useLocalSearchParams<QuickPlayPageParams>()
  return (
    <Screen
      compact
      title={title}
      back={backLabel ?? t('quickMatch.title')}
      onBack={() => router.back()}
      overlay={overlay}
      contentStyle={{ gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[6] }}
    >
      {children}
    </Screen>
  )
}

/** Choix de mon sujet, dans l'`overlay` de la page. */
function MyTopicSheet({ open, onClose, onTopic }: { open: boolean; onClose: () => void; onTopic: MyQuickMatch['setTopic'] }) {
  const t = useT()
  const pick = (topic: Parameters<typeof onTopic>[0]) => {
    onTopic(topic)
    onClose()
  }
  return (
    <TopicPickerSheet
      open={open}
      onClose={onClose}
      title={t('quickMatch.pickTitle')}
      subtitle={t('quickMatch.pickText')}
      onPick={pick}
      onRandom={() => pick(null)}
    />
  )
}

/** Lignes : être visible, et avec quel sujet. */
function PresenceRows({ mine, onPickTopic, last = false }: { mine: MyQuickMatch; onPickTopic: () => void; last?: boolean }) {
  const t = useT()
  const { known, visible, topic } = mine
  return (
    <>
      <ListRow
        icon={visible ? EyeIcon : EyeSlashIcon}
        label={t('quickMatch.visibleSwitch')}
        sub={t(visible ? 'quickMatch.visibleOn' : 'quickMatch.visibleOff')}
        control="toggle"
        on={visible}
        disabled={!known}
        loading={mine.changingVisible}
        onToggle={mine.setVisible}
      />
      <ListRow
        icon={DiceFiveIcon}
        label={t('quickMatch.myTopic')}
        sub={topic?.name ?? t('quickMatch.random')}
        disabled={!known}
        loading={mine.changingTopic}
        onPress={onPickTopic}
        last={last}
      />
    </>
  )
}

/** Être prévenu de chaque joueur qui cherche, et pendant combien de temps une fois allumé. `before` : lignes du même groupe, au-dessus. */
function NotifySettings({ mine, before }: { mine: MyQuickMatch; before?: ReactNode }) {
  const t = useT()
  const push = usePushPermission()
  const { known, alerted, alertDuration } = mine
  // Accordée d'ici, l'autorisation allume ce que le joueur était venu allumer.
  const allow = async () => {
    if ((await push.activate()) && !alerted) mine.setAlerted(true)
  }
  return (
    <>
      {push.blocked && (
        <Notice
          tone="info"
          icon={BellSlashIcon}
          title={t('quickMatch.alertBlocked')}
          message={t('quickMatch.alertBlockedText')}
          action={{ label: t('quickMatch.alertAllow'), loading: push.pending, onPress: () => void allow() }}
        />
      )}
      <View style={{ gap: tokens.space[3] }}>
        <ListGroup surface="surface">
          {before}
          <ListRow
            icon={BellIcon}
            label={t('quickMatch.alert')}
            sub={t('quickMatch.alertSub')}
            control="toggle"
            on={alerted}
            disabled={!known || !push.allowed}
            loading={mine.changingAlert}
            onToggle={mine.setAlerted}
            last
          />
        </ListGroup>
        <Text variant="callout" color="muted" style={{ paddingHorizontal: tokens.space[5] }}>
          {t('quickMatch.alertText')}
        </Text>
      </View>
      {push.allowed && alerted && (
        <View style={{ gap: tokens.space[3] }}>
          <SectionHeader title={t('quickMatch.alertDuring')} />
          <RadioGroup label={t('quickMatch.alertDuring')}>
            <ListGroup surface="surface">
              {ALERT_DURATIONS.map(({ value, label }, index) => (
                <ListRow
                  key={value}
                  label={t(label)}
                  control="radio"
                  on={value === alertDuration}
                  disabled={mine.changingDuration !== undefined && mine.changingDuration !== value}
                  loading={mine.changingDuration === value}
                  onToggle={() => mine.setDuration(value)}
                  last={index === ALERT_DURATIONS.length - 1}
                />
              ))}
            </ListGroup>
          </RadioGroup>
        </View>
      )}
    </>
  )
}

/** Ma présence, et la carte que les autres reçoivent. */
export function PresencePage() {
  const t = useT()
  const mine = useMyQuickMatch()
  const [picking, setPicking] = useState(false)
  return (
    <Page title={t('quickMatch.presence')} overlay={<MyTopicSheet open={picking} onClose={() => setPicking(false)} onTopic={mine.setTopic} />}>
      <ListGroup surface="surface">
        <PresenceRows mine={mine} onPickTopic={() => setPicking(true)} last />
      </ListGroup>
      {mine.visible && mine.card && (
        <View style={{ gap: tokens.space[3] }}>
          <SectionHeader title={t('quickMatch.myCard')} />
          <View style={{ alignSelf: 'center', width: '100%', maxWidth: 392, height: 432 }}>
            <PlayerSeekerCard seeker={mine.card} topic={mine.topic} />
          </View>
        </View>
      )}
    </Page>
  )
}

/** Être prévenu de chaque joueur qui cherche, une fois parti de Jouer. */
export function NotifyPage() {
  const t = useT()
  const mine = useMyQuickMatch()
  return (
    <Page title={t('quickMatch.alert')}>
      <NotifySettings mine={mine} />
    </Page>
  )
}

/** Ouverte depuis l'éclair : ma présence et « Me prévenir » ensemble. Ma carte vient d'être vue, elle n'y est pas répétée. */
export function QuickPlaySettingsPage() {
  const t = useT()
  const mine = useMyQuickMatch()
  const [picking, setPicking] = useState(false)
  return (
    <Page title={t('quickMatch.presence')} overlay={<MyTopicSheet open={picking} onClose={() => setPicking(false)} onTopic={mine.setTopic} />}>
      <NotifySettings mine={mine} before={<PresenceRows mine={mine} onPickTopic={() => setPicking(true)} />} />
    </Page>
  )
}
