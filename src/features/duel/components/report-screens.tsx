import { zodResolver } from '@hookform/resolvers/zod'
import { playerReportSchema, useReportPlayer, type PlayerReportReason } from '@joutio/client/player'
import {
  MAX_REPORT_COMMENT,
  questionReportDetails,
  questionReportReasons,
  questionReportSchema,
  useReportQuestion,
  type QuestionReportReason,
} from '@joutio/client/workshop'
import { Image } from 'expo-image'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Button, Field, FormScreen, ListGroup, ListRow, Text, tokens, useTheme } from '@/design-system'
import { BlockPlayerDialog } from '@/features/social/components/block-player-dialog'
import { useBlockPlayer } from '@/features/social/hooks/use-social'
import { currentLanguage, t, useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useReportedQuestions } from '../reported-store'
import { toastError } from '@/lib/errors'

const PLAYER_REASONS = (): { value: PlayerReportReason; label: string; sub: string }[] => [
  { value: 'HARASSMENT', label: t('report.player.HARASSMENT'), sub: t('report.player.HARASSMENT.sub') },
  { value: 'HATE_SPEECH', label: t('report.player.HATE_SPEECH'), sub: t('report.player.HATE_SPEECH.sub') },
  { value: 'INAPPROPRIATE_CONTENT', label: t('report.player.INAPPROPRIATE_CONTENT'), sub: t('report.player.INAPPROPRIATE_CONTENT.sub') },
  { value: 'CHEATING', label: t('report.player.CHEATING'), sub: t('report.player.CHEATING.sub') },
  { value: 'SPAM', label: t('report.player.SPAM'), sub: t('report.player.SPAM.sub') },
  { value: 'OTHER', label: t('report.player.OTHER'), sub: t('report.player.OTHER.sub') },
]

function Reasons<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { value: T; label: string; sub: string }[]
  value: readonly T[]
  onChange: (next: T[]) => void
}) {
  return (
    <ListGroup surface="surface">
      {items.map((item, index) => (
        <ListRow
          key={item.value}
          label={item.label}
          sub={item.sub}
          control="check"
          on={value.includes(item.value)}
          onToggle={(on) => onChange(on ? [...value, item.value] : value.filter((reason) => reason !== item.value))}
          last={index === items.length - 1}
        />
      ))}
    </ListGroup>
  )
}

const back = () => router.back()

export interface ReportPlayerParams {
  playerId: string
  name: string
  /** Duel de contexte, absent depuis une fiche joueur. */
  gameId?: string
  subtitle?: string
  /** Propose « Bloquer » après l'envoi (absent si le joueur l'est déjà). */
  canBlock?: string
  [key: string]: string | undefined
}

/**
 * Signaler un joueur depuis le résultat d'un duel ou sa fiche (`POST /api/players/{id}/reports`, motifs
 * `PlayerReportReason`, le duel en contexte), sur son écran. Après l'envoi : « Bloquer {pseudo} » ou « Fermer »
 * (`resultat.md` § Signalements) ; seulement « Fermer » si le joueur est déjà bloqué.
 */
export function ReportPlayerScreen() {
  const t = useT()
  const { playerId, name, gameId, subtitle, canBlock } = useLocalSearchParams<ReportPlayerParams>()
  const form = useForm({ resolver: zodResolver(playerReportSchema), mode: 'onChange', defaultValues: { reasons: [] as PlayerReportReason[], comment: '' } })
  const [sent, setSent] = useState(false)
  const [blockOpen, setBlockOpen] = useState(false)
  const block = useBlockPlayer({ playerId, pseudonym: name })
  const command = useReportPlayer()
  const report = {
    isPending: command.isPending,
    mutate: ({ reasons, comment }: { reasons: PlayerReportReason[]; comment: string }) => {
      command.mutate(
        { path: { playerId: playerId }, body: { reasons, comment: comment || null, gameId: gameId || null } },
        { onSuccess: () => setSent(true), onError: (error) => toastError(error, t('report.error')) },
      )
    },
  }
  return (
    <FormScreen
      title={sent ? t('report.sent') : t('report.playerTitle', { name })}
      subtitle={sent ? undefined : subtitle}
      back={gameId ? t('result.details') : t('player.title')}
      onBack={back}
      overlay={<BlockPlayerDialog open={blockOpen} name={name} onClose={() => setBlockOpen(false)} onConfirm={() => block.mutate(true, back)} />}
      footer={
        sent ? (
          canBlock ? (
            <View style={{ gap: tokens.space[3] }}>
              <Button full variant="tinted" tone="destructive" loading={block.isPending || block.isSuccess} onPress={() => setBlockOpen(true)}>
                {t('report.block', { name })}
              </Button>
              <Button full variant="plain" tone="neutral" onPress={back}>
                {t('play.close')}
              </Button>
            </View>
          ) : (
            <Button full variant="gray" tone="neutral" onPress={back}>
              {t('play.close')}
            </Button>
          )
        ) : (
          <Button
            full
            size="L"
            disabled={!form.formState.isValid}
            loading={report.isPending}
            onPress={() => void form.handleSubmit((values) => report.mutate(values))()}
          >
            {t('report.send')}
          </Button>
        )
      }
    >
      {sent ? (
        <Text variant="callout" color="muted" align="center">
          {canBlock ? t('report.thanksBlock') : t('report.playerThanks')}
        </Text>
      ) : (
        <>
          <Controller
            control={form.control}
            name="reasons"
            render={({ field }) => <Reasons items={PLAYER_REASONS()} value={field.value} onChange={field.onChange} />}
          />
          <Controller
            control={form.control}
            name="comment"
            render={({ field }) => (
              <Field
                label={t('report.details')}
                placeholder={t('report.playerPlaceholder')}
                multiline
                value={field.value}
                maxLength={MAX_REPORT_COMMENT}
                counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_REPORT_COMMENT })}
                onChangeText={field.onChange}
              />
            )}
          />
          <Text variant="caption" color="muted" align="center">
            {t('report.anonymous', { name })}
          </Text>
        </>
      )}
    </FormScreen>
  )
}

export interface ReportQuestionParams {
  questionId: string
  gameId: string
  subtitle: string
  /** La question telle que jouée. */
  text: string
  answer: string
  imageUrl?: string
  [key: string]: string | undefined
}

/** La question signalée, et la réponse qu'elle attend. */
function ReportedQuestion({ text, answer, imageUrl }: Pick<ReportQuestionParams, 'text' | 'answer' | 'imageUrl'>) {
  const t = useT()
  const { colors, radius } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.space[4],
        paddingHorizontal: tokens.space[5],
        paddingVertical: tokens.space[4],
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
      }}
    >
      {imageUrl && <Image source={imageUrl} contentFit="cover" accessible={false} style={{ width: 64, height: 64, borderRadius: radius.md }} />}
      <View style={{ flex: 1, minWidth: 0, gap: tokens.space[2] }}>
        <Text variant="headline">{text}</Text>
        <Text variant="caption" color="muted">
          {t('report.expected', { answer })}
        </Text>
      </View>
    </View>
  )
}

/**
 * Signaler la question d'une manche (`POST /api/questions/{id}/reports`), ouvert depuis Détails du duel. Plusieurs
 * motifs, ceux de l'image seulement si la question en a une ; la précision demande ce qui aide à traiter le motif choisi.
 */
export function ReportQuestionScreen() {
  const t = useT()
  const { questionId, gameId, subtitle, text, answer, imageUrl } = useLocalSearchParams<ReportQuestionParams>()
  const markReported = useReportedQuestions((state) => state.add)
  const form = useForm({ resolver: zodResolver(questionReportSchema), mode: 'onChange', defaultValues: { reasons: [] as QuestionReportReason[], comment: '' } })
  const [sent, setSent] = useState(false)
  const command = useReportQuestion()
  const report = {
    isPending: command.isPending,
    mutate: ({ question, reasons, comment }: { question: string; reasons: QuestionReportReason[]; comment: string }) => {
      command.mutate(
        { path: { questionId: question }, body: { gameId, reasons, comment: comment || null, language: currentLanguage() } },
        {
          onSuccess: () => {
            setSent(true)
            markReported(questionId)
          },
          onError: (error) => toastError(error, t('report.error')),
        },
      )
    },
  }
  const items = questionReportReasons(Boolean(imageUrl)).map((item) => ({ value: item.value, label: t(item.label), sub: t(item.sub) }))
  const details = questionReportDetails(useWatch({ control: form.control, name: 'reasons' }))
  return (
    <FormScreen
      title={sent ? t('report.sent') : t('result.reportQuestion')}
      subtitle={sent ? undefined : subtitle}
      back={t('result.details')}
      onBack={back}
      footer={
        sent ? (
          <Button full variant="gray" tone="neutral" onPress={back}>
            {t('play.close')}
          </Button>
        ) : (
          <Button
            full
            size="L"
            disabled={!form.formState.isValid}
            loading={report.isPending}
            onPress={() => void form.handleSubmit((values) => report.mutate({ question: questionId, ...values }))()}
          >
            {t('report.send')}
          </Button>
        )
      }
    >
      {sent ? (
        <Text variant="callout" color="muted" align="center">
          {t('report.questionThanks')}
        </Text>
      ) : (
        <>
          <ReportedQuestion text={text} answer={answer} imageUrl={imageUrl} />
          <Controller control={form.control} name="reasons" render={({ field }) => <Reasons items={items} value={field.value} onChange={field.onChange} />} />
          <Controller
            control={form.control}
            name="comment"
            render={({ field }) => (
              <Field
                label={t(details.label)}
                placeholder={t(details.placeholder)}
                multiline
                value={field.value}
                maxLength={MAX_REPORT_COMMENT}
                counter={t('mobile.authoring.counter', { count: field.value.length, max: MAX_REPORT_COMMENT })}
                onChangeText={field.onChange}
              />
            )}
          />
          <Text variant="caption" color="muted" align="center">
            {t('report.questionAnonymous')}
          </Text>
        </>
      )}
    </FormScreen>
  )
}
