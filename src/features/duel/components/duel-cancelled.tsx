import type { DuelAbort } from '@joutio/client/game'
import type { TopicItem } from '@joutio/client/topics'
import { router } from '@/shared/navigation/router'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, EmptyState, HourglassLowIcon, tokens, useTheme, UserCircleDashedIcon, TopBannerFrame, useScreenTopInset } from '@/design-system'
import { useStartMatchmaking } from '@/features/play/hooks/use-play'
import { useT } from '@/lib/i18n'

/**
 * Partie sans bilan (`etats-systeme.md`) : « Adversaire absent » si elle n'a pas démarré faute de l'autre, « Partie
 * annulée » si c'est ce joueur qui a manqué, « Partie expirée » sinon. Elo inchangé. Refaire une recherche remplace le
 * duel par l'appariement, sur le même sujet.
 */
export function DuelCancelled({ reason, topic }: { reason: DuelAbort | 'EXPIRED'; topic: TopicItem }) {
  const t = useT()
  const insets = useSafeAreaInsets()
  const screenTop = useScreenTopInset()
  const matchmaking = useStartMatchmaking({ replace: true })
  // Refaire une recherche remplace le duel par l'appariement : le duel est quitté, puis la recherche s'ouvre.
  const search = () => matchmaking.mutate(topic.topicId)

  return (
    <Content insetsTop={screenTop} insetsBottom={insets.bottom}>
      <EmptyState
        icon={reason === 'ABSENT' ? UserCircleDashedIcon : HourglassLowIcon}
        title={t(reason === 'ABSENT' ? 'duel.absent' : reason === 'EXPIRED' ? 'duel.expired' : 'mm.abortCancelled')}
        description={t(reason === 'ABSENT' ? 'duel.absentText' : reason === 'EXPIRED' ? 'duel.expiredText' : 'mm.abortCancelledText')}
        action={
          <View style={{ alignSelf: 'stretch', gap: tokens.space[2] }}>
            <Button full loading={matchmaking.isPending} onPress={search}>
              {t('duel.searchAgain')}
            </Button>
            <Button full variant="plain" tone="neutral" onPress={() => router.back()}>
              {t('duel.backToTopic')}
            </Button>
          </View>
        }
      />
    </Content>
  )
}

function Content({ insetsTop, insetsBottom, children }: { insetsTop: number; insetsBottom: number; children: React.ReactNode }) {
  const { colors } = useTheme()
  return (
    <TopBannerFrame style={{ backgroundColor: colors.bg }}>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          paddingHorizontal: tokens.space[5],
          paddingTop: insetsTop,
          paddingBottom: insetsBottom,
          backgroundColor: colors.bg,
        }}
      >
        {children}
      </View>
    </TopBannerFrame>
  )
}
