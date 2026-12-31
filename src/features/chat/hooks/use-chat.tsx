import { messageText, useChatBubble, useSendMessage, type Chat, type ChatPlace } from '@joutio/client/chat'
import { useIsFocused } from 'expo-router'
import { useState } from 'react'
import { BarButton, ChatCircleIcon, SpeechBubble } from '@/design-system'
import { toastError } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { readServerNow } from '@/lib/realtime/server-clock'
import { EmoteSheet } from '../components/emote-sheet'

export type ChatOptions = {
  place: ChatPlace
  /** `null` : personne à qui parler, rien ne se montre. */
  chat: Chat | null
  playerId: string
  names: { me: string; opponent: string }
  onOpen: () => void
}

/** Le chat vu du salon ou du résultat (`chat.md` § 2) : bouton de la barre, bulles, et l'envoi d'une emote par Interagir. */
export function useChat({ place, chat, playerId, names, onOpen }: ChatOptions) {
  const t = useT()
  // Le chat, poussé, est ouvert par-dessus : l'écran n'a plus le focus.
  const focused = useIsFocused()
  const { send, sending } = useSendMessage(place)
  const bubble = useChatBubble(chat, playerId, { active: focused, serverNow: readServerNow })
  const [choosing, setChoosing] = useState(false)
  const bubbleOf = (side: 'me' | 'opponent') =>
    bubble?.from === side ? (
      <SpeechBubble key={bubble.id} author={names[side]} side={side} text={messageText(bubble, t)} emote={bubble.emote ?? undefined} onOpen={onOpen} />
    ) : undefined
  if (!chat) return null
  return {
    bubbles: { me: bubbleOf('me'), opponent: bubbleOf('opponent') },
    button: <BarButton icon={ChatCircleIcon} label={t('chat.open', { name: names.opponent })} badge={chat.unread > 0 ? 'dot' : undefined} onPress={onOpen} />,
    interact: { disabled: chat.status !== 'OPEN', loading: sending, onPress: () => setChoosing(true) },
    sheet: (
      <EmoteSheet
        chat={chat}
        open={choosing}
        onClose={() => setChoosing(false)}
        onSelect={(emote) => send({ emote }, { onError: (error) => toastError(error, t('chat.sendError')) })}
      />
    ),
  }
}
