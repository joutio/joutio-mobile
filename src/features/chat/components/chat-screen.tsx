import {
  chatMessagesOf,
  chatNotice,
  messageText,
  quickReplyText,
  useReadChat,
  useSendMessage,
  type Chat,
  type ChatPlace,
  type MessageContent,
} from '@joutio/client/chat'
import { useRef, useState } from 'react'
import { View, type ScrollViewInstance } from 'react-native'
import { BottomActions, Button, ChatCircleIcon, Chip, EmptyState, Message, Pill, Screen, SmileyIcon, Text, tokens } from '@/design-system'
import { toastError } from '@/lib/errors'
import { useLanguage, useT } from '@/lib/i18n'
import { EmoteSheet } from './emote-sheet'

export interface ChatScreenProps {
  place: ChatPlace
  chat: Chat
  playerId: string
  names: { me: string; opponent: string }
  /** Rappel de la partie, en tête du fil. */
  recap: string
  /** Écran précédent : « Salon » ou « Résultat ». */
  back: string
  onBack: () => void
}

/**
 * Chat de partie (`chat.md` § 3) : emotes et réponses rapides, sans saisie libre. Poussé sur l'écran qui l'a ouvert, qui reste
 * monté : le joueur y est toujours présent.
 */
export function ChatScreen({ place, chat, playerId, names, recap, back, onBack }: ChatScreenProps) {
  const t = useT()
  const language = useLanguage()
  const { send, sending } = useSendMessage(place)
  useReadChat(place, chat)
  const [choosing, setChoosing] = useState(false)
  const scroll = useRef<ScrollViewInstance>(null)
  const messages = chatMessagesOf(chat, playerId, language)
  const notice = chatNotice(chat, names.opponent, t)
  const say = (content: MessageContent) => send(content, { onError: (error) => toastError(error, t('chat.sendError')) })
  return (
    <Screen
      title={names.opponent}
      back={back}
      onBack={onBack}
      scrollRef={scroll}
      // Le dernier message reste visible, à l'ouverture comme à l'arrivée d'un autre.
      scrollProps={{ onContentSizeChange: () => messages.length > 0 && scroll.current?.scrollToEnd() }}
      contentStyle={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}
      overlay={<EmoteSheet chat={chat} open={choosing} onClose={() => setChoosing(false)} onSelect={(emote) => say({ emote })} />}
      bottomBar={
        <BottomActions>
          {notice ? (
            <Text variant="callout" color="muted" align="center" accessibilityLiveRegion="polite" style={{ paddingVertical: tokens.space[3] }}>
              {notice}
            </Text>
          ) : (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  columnGap: tokens.space[3],
                  rowGap: tokens.space[4],
                  paddingVertical: tokens.space[2],
                }}
              >
                {chat.quickReplies.map((quickReply) => (
                  <Chip key={quickReply} variant="suggestion" disabled={sending} onPress={() => say({ quickReply })}>
                    {quickReplyText(quickReply, t)}
                  </Chip>
                ))}
              </View>
              <Button full size="L" variant="gray" tone="neutral" icon={SmileyIcon} disabled={sending} onPress={() => setChoosing(true)}>
                {t('chat.sendEmote')}
              </Button>
            </>
          )}
        </BottomActions>
      }
    >
      <View style={{ alignItems: 'center' }}>
        <Pill>{recap}</Pill>
      </View>
      {messages.length === 0 && <EmptyState icon={ChatCircleIcon} title={t('chat.emptyTitle')} description={t('chat.emptyText', { name: names.opponent })} />}
      {messages.map((message) => (
        <Message
          key={message.id}
          from={message.from === 'me' ? 'me' : 'opp'}
          author={names[message.from]}
          text={messageText(message, t)}
          emote={message.emote ?? undefined}
          meta={message.time ?? undefined}
        />
      ))}
    </Screen>
  )
}
