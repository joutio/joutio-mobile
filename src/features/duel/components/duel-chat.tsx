import { useEffect, useRef, useState } from 'react'
import { View, type ScrollViewInstance } from 'react-native'
import { Composer, Message, Pill, Screen, tokens } from '@/design-system'
import { t, useT } from '@/lib/i18n'

/** Réponses rapides du chat d'après-duel. */
const SUGGESTIONS = () => [t('mobile.chat.wellPlayed'), t('mobile.chat.rematch'), t('mobile.chat.tooGood'), 'GG']

interface ChatMessage {
  id: string
  text: string
  mine: boolean
}

const OPENING = (): ChatMessage => ({ id: 'hello', text: t('mobile.chat.niceGame'), mine: false })
/**
 * Conversations mockées, conservées le temps de la session : le chat est un écran poussé, revenir au résultat puis
 * le rouvrir ne doit pas effacer les messages (le serveur n'a pas encore de messagerie, décision du 2026-11-05).
 */
const conversations = new Map<string, ChatMessage[]>()

/**
 * Chat d'après-duel (`resultat.md` § 6) : **mock** (décision du 2026-11-05), le serveur n'a pas encore de messagerie.
 * Rappel du duel en tête, réponses rapides ; les messages restent sur l'appareil.
 */
export function DuelChat({ gameId, opponentName, recap, onBack }: { gameId: string; opponentName: string; recap: string; onBack: () => void }) {
  const t = useT()
  const scroll = useRef<ScrollViewInstance>(null)
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>(() => conversations.get(gameId) ?? [OPENING()])
  useEffect(() => {
    conversations.set(gameId, messages)
  }, [gameId, messages])
  const send = (text: string) => {
    const value = text.trim()
    if (!value) return
    setMessages((current) => [...current, { id: `${Date.now()}`, text: value, mine: true }])
    setDraft('')
  }
  return (
    <Screen
      title={opponentName}
      back={t('pending.result')}
      onBack={onBack}
      scrollRef={scroll}
      // Le dernier message reste visible : à l'envoi, et à l'ouverture du clavier (qui allonge le contenu).
      scrollProps={{ onContentSizeChange: () => scroll.current?.scrollToEnd(), keyboardShouldPersistTaps: 'handled' }}
      contentStyle={{ gap: tokens.space[3], paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}
      stickyBottomBar
      bottomBar={
        <View style={{ paddingHorizontal: tokens.space[5], paddingVertical: tokens.space[3] }}>
          <Composer value={draft} onChange={setDraft} onSend={send} placeholder={t('mobile.chat.message')} suggestions={SUGGESTIONS()} onSuggestion={send} />
        </View>
      }
    >
      <Pill style={{ alignSelf: 'center' }}>{recap}</Pill>
      {messages.map((message) => (
        <Message key={message.id} text={message.text} from={message.mine ? 'me' : 'opp'} author={message.mine ? undefined : opponentName} />
      ))}
    </Screen>
  )
}
