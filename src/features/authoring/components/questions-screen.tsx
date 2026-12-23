import { useLocalSearchParams } from 'expo-router'
import { router } from '@/shared/navigation/router'
import { useState } from 'react'
import { View } from 'react-native'
import {
  ArchiveIcon,
  ArrowsDownUpIcon,
  Notice,
  Button,
  Chip,
  CheckCircleIcon,
  EmptyState,
  FeedFooter,
  HourglassMediumIcon,
  IconButton,
  ListChecksIcon,
  ListGroup,
  ListRow,
  MagnifyingGlassIcon,
  MobileSheet,
  MobileTopBar,
  PlusIcon,
  ProgressBar,
  ProhibitIcon,
  RadioGroup,
  Screen,
  SearchHeader,
  SectionHeader,
  Skeleton,
  Text,
  tokens,
  useTheme,
  WarningCircleIcon,
  XCircleIcon,
  type Icon,
} from '@/design-system'
import { contentOfPages } from '@joutio/client/core'
import {
  useWorkshopQuestionsScreen,
  useWorkshopTopicScreen,
  type QuestionStatus,
  type WorkshopQuestionFilters,
  type WorkshopQuestionRow,
} from '@joutio/client/workshop'
import { useCreationQuota } from '../hooks/use-authoring'
import { FrozenNotice } from './frozen-notice'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { STATUS_LABEL, questionsLabel, reportsLabel, t, type MessageKey, useT } from '@/lib/i18n'

const GUTTER = tokens.space[5]
const PAGE_SIZE = 10

type QuestionSort = NonNullable<WorkshopQuestionFilters['sort']>
type StatusFilter = 'ALL' | QuestionStatus
type TranslationFilter = 'ALL' | 'TRANSLATED' | 'UNTRANSLATED'

const SORTS: readonly { value: QuestionSort; label: MessageKey }[] = [
  { value: 'RECENT', label: 'workshop.sortRecent' },
  { value: 'OLDEST', label: 'workshop.sortOldest' },
  { value: 'MOST_REPORTED', label: 'workshop.sortReported' },
  { value: 'ALPHABETICAL', label: 'workshop.sortAlpha' },
]

/** « Tous les statuts » laisse de côté les archivées : on les retrouve par leur filtre. */
const STATUS_FILTERS: readonly { value: StatusFilter; label: MessageKey }[] = [
  { value: 'ALL', label: 'workshop.statusAll' },
  { value: 'APPROVED', label: STATUS_LABEL.APPROVED },
  { value: 'PENDING', label: STATUS_LABEL.PENDING },
  { value: 'REJECTED', label: STATUS_LABEL.REJECTED },
  { value: 'SUSPENDED', label: STATUS_LABEL.SUSPENDED },
  { value: 'ARCHIVED', label: STATUS_LABEL.ARCHIVED },
]

const TRANSLATION_FILTERS: readonly { value: TranslationFilter; label: MessageKey }[] = [
  { value: 'ALL', label: 'workshop.translationAll' },
  { value: 'TRANSLATED', label: 'workshop.translated' },
  { value: 'UNTRANSLATED', label: 'workshop.untranslated' },
]

/** Sous-ligne : statut, signalements ouverts, traduction. */
const questionSub = (question: WorkshopQuestionRow) => {
  const status = t(STATUS_LABEL[question.status])
  const reports = question.openReports > 0 ? ` · ${reportsLabel(t, question.openReports)}` : ''
  return `${status}${reports} · ${t(question.translated ? 'workshop.translatedLower' : 'workshop.untranslatedLower')}`
}

/** Statut à gauche de la ligne, en icône pleine ; le sous-titre le dit aussi en toutes lettres. */
const STATUS_ICON: Record<QuestionStatus, { icon: Icon; color: 'correct' | 'accentInk' | 'wrong' | 'muted' }> = {
  ARCHIVED: { icon: ArchiveIcon, color: 'muted' },
  APPROVED: { icon: CheckCircleIcon, color: 'correct' },
  PENDING: { icon: HourglassMediumIcon, color: 'accentInk' },
  SUSPENDED: { icon: ProhibitIcon, color: 'wrong' },
  REJECTED: { icon: XCircleIcon, color: 'wrong' },
}

function StatusIcon({ status }: { status: QuestionStatus }) {
  const { colors } = useTheme()
  const { icon: StatusGlyph, color } = STATUS_ICON[status]
  return <StatusGlyph size={20} weight="fill" color={colors[color]} />
}

export interface QuestionsRouteParams {
  id: string
  name?: string
  [key: string]: string | undefined
}

/** Ouvre l'éditeur de question en modale (création sans `questionId`). */
export function openQuestionEditor(topicId: string, questionId?: string, resolveReports = false) {
  router.push({
    pathname: '/question-editor',
    params: { topicId, questionId: questionId ?? '', resolveReports: resolveReports ? '1' : '' },
  })
}

function FilterOptions<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <View style={{ gap: tokens.space[4] }}>
      <SectionHeader title={label} />
      <RadioGroup label={label}>
        <ListGroup>
          {options.map((option, index) => (
            <ListRow
              key={option.value}
              label={option.label}
              control="radio"
              on={value === option.value}
              onToggle={() => onChange(option.value)}
              last={index === options.length - 1}
            />
          ))}
        </ListGroup>
      </RadioGroup>
    </View>
  )
}

/**
 * Questions (`creation.md` § 1, `WorkshopQuestionsScreen`) : même page en brouillon et publié. Recherche et filtres dans
 * l'en-tête fixe, comme Tous les titres, jugés par le serveur ; repère du plafond une fois publié. 10 par page, retour
 * à la première à chaque recherche ou filtre.
 */
export function QuestionsScreen() {
  const t = useT()
  const params = useLocalSearchParams<QuestionsRouteParams>()
  const topicId = params.id
  const frozen = useWorkshopTopicScreen(topicId).data?.frozen === true
  const quota = useCreationQuota()
  const [query, setQuery] = useState('')
  const q = useDebounced(query.trim(), 250)
  const [status, setStatus] = useState<StatusFilter>('ALL')
  const [translation, setTranslation] = useState<TranslationFilter>('ALL')
  const [sort, setSort] = useState<QuestionSort>('RECENT')
  const [filterOpen, setFilterOpen] = useState(false)
  const list = useWorkshopQuestionsScreen(topicId, {
    q: q || undefined,
    status: status === 'ALL' ? undefined : status,
    translated: translation === 'ALL' ? undefined : translation === 'TRANSLATED',
    sort,
    size: PAGE_SIZE,
  })
  const first = list.data?.pages[0]
  const questions = contentOfPages(list.data?.pages, (page) => page.page)
  const total = first?.page.totalElements ?? 0
  const draft = (first?.status ?? 'DRAFT') === 'DRAFT'
  const ceiling = first?.questions ?? { count: 0, max: 0 }
  // Au plafond de Premium, l'ajout se désactive ; sans Premium, le refus de theme ouvre la feuille Premium.
  const atCeiling = quota?.premium === true && ceiling.count >= ceiling.max
  const canAdd = first?.actions.includes('ADD_QUESTION') === true && !atCeiling
  const sorts = SORTS.filter((option) => !draft || option.value !== 'MOST_REPORTED')
  const filterActive = status !== 'ALL' || translation !== 'ALL'
  const searching = q !== '' || filterActive
  const source = pagedQuery(list)
  const reset = () => {
    setStatus('ALL')
    setTranslation('ALL')
    setSort('RECENT')
  }
  const add = () => openQuestionEditor(topicId)

  const header = (
    <SearchHeader
      title={t('topic.questions')}
      titleBar={
        <MobileTopBar
          variant="inline"
          back={t('pending.topic')}
          onBack={() => router.back()}
          title={t('topic.questions')}
          right={<IconButton icon={PlusIcon} label={t('workshop.addQuestion')} variant="plain" tone="accent" disabled={!canAdd} onPress={add} />}
        />
      }
      searchVisible={total > 0 || searching}
      value={query}
      onChange={setQuery}
      placeholder={t('workshop.searchQuestion')}
      filterLabel={t('mobile.authoring.sortFilterQuestions')}
      filterDot={filterActive}
      onFilter={() => setFilterOpen(true)}
    />
  )

  const empty = () => {
    if (list.isPending)
      return (
        <View style={{ gap: tokens.space[3] }}>
          <Skeleton shape="row" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </View>
      )
    if (!first)
      return (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('workshop.questionsError')}
          description={t('home.errorText')}
          action={
            <Button style={{ alignSelf: 'center' }} loading={list.isRefetching} onPress={() => void list.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      )
    if (!searching)
      return (
        <EmptyState
          icon={ListChecksIcon}
          title={t('workshop.noQuestion')}
          description={quota ? t('workshop.noQuestionText', { min: quota.minimumPlayableQuestions }) : undefined}
          action={
            canAdd ? (
              <Button full icon={PlusIcon} onPress={add}>
                {t('workshop.addQuestion')}
              </Button>
            ) : undefined
          }
        />
      )
    return (
      <EmptyState
        icon={MagnifyingGlassIcon}
        title={t('workshop.noQuestionFound')}
        description={t('workshop.noQuestionFoundText')}
        action={
          <Button
            full
            onPress={() => {
              setQuery('')
              reset()
            }}
          >
            {t('workshop.showAll')}
          </Button>
        }
      />
    )
  }

  return (
    <Screen
      header={header}
      loadMore={loadMoreOptions(source)}
      onRefresh={() => list.refetch()}
      contentStyle={{ gap: tokens.space[3], paddingHorizontal: GUTTER, paddingTop: tokens.space[1], paddingBottom: tokens.space[7] }}
      overlay={
        <MobileSheet
          open={filterOpen}
          onClose={() => setFilterOpen(false)}
          title={t('workshop.sortAndFilter')}
          action={
            <Button variant="plain" size="S" onPress={reset}>
              {t('topics.reset')}
            </Button>
          }
          footer={
            <Button full onPress={() => setFilterOpen(false)}>
              {t('workshop.show', { shown: questionsLabel(t, total) })}
            </Button>
          }
        >
          <View style={{ gap: tokens.space[6] }}>
            <FilterOptions
              label={t('topics.sortBy')}
              options={sorts.map((option) => ({ ...option, label: t(option.label) }))}
              value={sort}
              onChange={setSort}
            />
            <FilterOptions
              label={t('workshop.status')}
              options={STATUS_FILTERS.map((option) => ({ ...option, label: t(option.label) }))}
              value={status}
              onChange={setStatus}
            />
            <FilterOptions
              label={t('workshop.translation')}
              options={TRANSLATION_FILTERS.map((option) => ({ ...option, label: t(option.label) }))}
              value={translation}
              onChange={setTranslation}
            />
          </View>
        </MobileSheet>
      }
    >
      {first ? (
        <View style={{ gap: tokens.space[3] }}>
          {/* Brouillon : l'avancement vers la publication est sur Mon sujet. */}
          {!draft && ceiling.max > 0 && (
            <ProgressBar label={t('workshop.ceiling', { count: ceiling.count, max: ceiling.max })} value={Math.min(100, (ceiling.count * 100) / ceiling.max)} />
          )}
          {frozen && quota && <FrozenNotice quota={quota} />}
          {atCeiling && <Notice tone="info" title={t('workshop.fullTitle')} message={t('workshop.fullText', { max: ceiling.max })} />}
        </View>
      ) : null}
      {questions.length === 0 ? (
        empty()
      ) : (
        <>
          {/* Total et tri courant toujours visibles, comme Sujets ; la puce ouvre la feuille. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[3] }}>
            <Text variant="callout" color="muted">
              {questionsLabel(t, total)}
            </Text>
            <Chip icon={ArrowsDownUpIcon} onPress={() => setFilterOpen(true)}>
              {t(SORTS.find((option) => option.value === sort)?.label ?? 'workshop.sortRecent')}
            </Chip>
          </View>
          <ListGroup surface="surface">
            {questions.map((item, index) => (
              <ListRow
                key={item.questionId}
                leading={<StatusIcon status={item.status} />}
                label={item.text}
                sub={questionSub(item)}
                control="chevron"
                onPress={() => openQuestionEditor(topicId, item.questionId)}
                last={index === questions.length - 1}
              />
            ))}
          </ListGroup>
          <FeedFooter {...feedFooterProps(source)} endLabel={t('workshop.questionsEnd')} />
        </>
      )}
    </Screen>
  )
}
