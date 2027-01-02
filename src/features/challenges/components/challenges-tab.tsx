import { router } from '@/shared/navigation/router'
import { View } from 'react-native'
import { Button, EmptyState, ListGroup, SectionHeader, SeeAllRow, SwordIcon, TabScrollView, tokens } from '@/design-system'
import { useT } from '@/lib/i18n'
import type { ChallengeList } from '../hooks/use-challenge-list'
import { ChallengeRow } from './challenge-row'

const PAGE = { flexGrow: 1, gap: tokens.space[6], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }

/** Les reçus n'ont pas de plafond : l'onglet en montre quelques-uns, et ouvre la liste. */
const RECEIVED_PREVIEW = 3

const openAll = () => router.push('/social/challenges')

/**
 * Onglet Défis de Social (`social.md` § Défis) : Reçus d'abord, ils attendent une réponse, puis Envoyés. Une section vide
 * disparaît.
 */
export function ChallengesTab({ list: { received, counts, sent, actions, now }, onPlayers }: { list: ChallengeList; onPlayers: () => void }) {
  const t = useT()
  const total = counts?.received ?? 0
  const more = total > RECEIVED_PREVIEW
  const preview = received.slice(0, RECEIVED_PREVIEW)
  return (
    <TabScrollView showsVerticalScrollIndicator={false} contentContainerStyle={PAGE}>
      {received.length + sent.length === 0 && (
        <EmptyState
          icon={SwordIcon}
          title={t('challenges.emptyTitle')}
          description={t('challenges.emptyText')}
          action={
            <Button full onPress={onPlayers}>
              {t('challenges.challengePlayer')}
            </Button>
          }
        />
      )}
      {received.length > 0 && (
        <View style={{ gap: tokens.space[4] }}>
          <SectionHeader
            title={t('challenges.received')}
            action={
              more && (
                <Button size="S" variant="plain" style={{ marginRight: -tokens.space[4] }} onPress={openAll}>
                  {t('home.seeAll')}
                </Button>
              )
            }
          />
          <ListGroup surface="surface">
            {preview.map((challenge, index) => (
              <ChallengeRow key={challenge.challengeId} challenge={challenge} kind="received" last={!more && index === preview.length - 1} now={now} actions={actions} />
            ))}
            <SeeAllRow attached total={total} shown={RECEIVED_PREVIEW} of="challenges" onPress={openAll} />
          </ListGroup>
        </View>
      )}
      {sent.length > 0 && (
        <View style={{ gap: tokens.space[4] }}>
          <SectionHeader title={t('challenges.sent')} />
          <ListGroup surface="surface">
            {sent.map((challenge, index) => (
              <ChallengeRow key={challenge.challengeId} challenge={challenge} kind="sent" last={index === sent.length - 1} now={now} actions={actions} />
            ))}
          </ListGroup>
        </View>
      )}
    </TabScrollView>
  )
}
