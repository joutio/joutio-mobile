import { alertText } from '@joutio/client/home'
import { View } from 'react-native'
import { BellIcon, BellRingingIcon, Button, EyeIcon, EyeSlashIcon, LiveDot, tokens } from '@/design-system'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import type { MyQuickMatch } from '../hooks/use-my-quick-match'

const Live = () => <LiveDot />

/**
 * Collés sous la barre de Jouer, à la même place dans tous ses états : ma présence, et « Me prévenir ». Chacun dit son état et ouvre sa page.
 */
export function QuickPlayControls({ mine }: { mine: MyQuickMatch }) {
  const t = useT()
  const { known, visible, alerted } = mine
  const notice = alertText(mine, t)
  const presence = !known
    ? { icon: EyeIcon, text: t('quickMatch.presence') }
    : visible
      ? { icon: Live, text: t('quickMatch.visible') }
      : { icon: EyeSlashIcon, text: t('quickMatch.hidden') }
  return (
    <View style={{ flexDirection: 'row', gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}>
      <Button
        size="M"
        variant="gray"
        tone="neutral"
        full
        style={{ flex: 1 }}
        icon={presence.icon}
        disabled={!known}
        accessibilityLabel={known ? t('quickMatch.presenceA11y', { state: presence.text }) : undefined}
        onPress={() => router.push('/quick-match/presence')}
      >
        {presence.text}
      </Button>
      <Button
        size="M"
        variant={alerted ? 'tinted' : 'gray'}
        tone={alerted ? 'accent' : 'neutral'}
        full
        style={{ flex: 1 }}
        icon={alerted ? BellRingingIcon : BellIcon}
        disabled={!known}
        accessibilityLabel={alerted ? t('quickMatch.alertA11y', { state: notice }) : undefined}
        onPress={() => router.push('/quick-match/notify')}
      >
        {notice}
      </Button>
    </View>
  )
}
