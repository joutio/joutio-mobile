import { useQuickMatchHost, type QuickMatchFound } from '@joutio/client/home'
import { usePathname } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { BackHandler } from 'react-native'
import { AboveSheets, FromBolt } from '@/design-system'
import { useQuickMatchStore } from '@/features/quick-match'
import { occupy, useBusy } from '@/lib/busy'
import { useT } from '@/lib/i18n'
import { onTouch } from '@/lib/touches'
import { FoundMatch } from './found-match'

/** La partie rapide du joueur, suivie dans toute l'app : rejoint, l'adversaire s'ouvre depuis l'éclair, au-dessus de l'écran. */
export function QuickMatchHost() {
  const [found, setFound] = useState<QuickMatchFound | null>(null)
  const opened = useQuickMatchStore((state) => state.opened)
  const onFound = useCallback((match: QuickMatchFound) => {
    useQuickMatchStore.setState({ opened: null })
    setFound(match)
  }, [])
  useQuickMatchHost({ opened, busy: useBusy(), onTouch, onFound })
  const onDone = useCallback(() => setFound(null), [])
  return found && <Found key={found.roomId} {...found} onDone={onDone} />
}

function Found({ roomId, topic, opponent, onDone }: QuickMatchFound & { onDone: () => void }) {
  const t = useT()
  useEffect(occupy, [])
  // Le duel, ou ce qui explique son échec, s'ouvre sous les volets fermés du face-à-face : la scène s'en va à ce moment-là.
  const pathname = usePathname()
  const [openedOn] = useState(pathname)
  const left = pathname !== openedOn
  useEffect(() => {
    if (left) onDone()
  }, [left, onDone])
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onDone()
      return true
    })
    return () => back.remove()
  }, [onDone])
  return (
    <AboveSheets>
      <FromBolt>
        <FoundMatch
          roomId={roomId}
          topic={topic}
          opponent={opponent}
          announce={t('quickMatch.facing', { name: opponent.player.pseudonym })}
          replace={false}
          onCancelled={onDone}
        />
      </FromBolt>
    </AboveSheets>
  )
}
