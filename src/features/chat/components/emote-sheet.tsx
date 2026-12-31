import { chatEmotesOf, type Chat } from '@joutio/client/chat'
import { View } from 'react-native'
import { EmoteTile, MobileSheet, tokens, type EmoteProps } from '@/design-system'
import { useT } from '@/lib/i18n'

const COLUMNS = 3

/** Choix d'une emote : la toucher l'envoie et ferme la feuille. */
export function EmoteSheet({
  chat,
  open,
  onClose,
  onSelect,
}: {
  chat: Chat
  open: boolean
  onClose: () => void
  onSelect: (emote: EmoteProps['code']) => void
}) {
  const t = useT()
  const emotes = chatEmotesOf(chat)
  const rows = Array.from({ length: Math.ceil(emotes.length / COLUMNS) }, (_, row) => emotes.slice(row * COLUMNS, (row + 1) * COLUMNS))
  return (
    <MobileSheet open={open} onClose={onClose} title={t('chat.interact')}>
      <View style={{ gap: tokens.space[3] }}>
        {rows.map((row) => (
          <View key={row[0]} style={{ flexDirection: 'row', gap: tokens.space[3] }}>
            {row.map((code) => (
              <EmoteTile
                key={code}
                code={code}
                label={t(`collection.cosmetic.${code}`)}
                style={{ flex: 1, minWidth: 0 }}
                onSelect={() => {
                  onSelect(code)
                  onClose()
                }}
              />
            ))}
            {/* La dernière rangée garde la largeur des autres. */}
            {Array.from({ length: COLUMNS - row.length }, (_, index) => (
              <View key={index} style={{ flex: 1 }} />
            ))}
          </View>
        ))}
      </View>
    </MobileSheet>
  )
}
