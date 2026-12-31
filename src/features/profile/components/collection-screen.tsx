import { ARTICLE_TYPES, filteredCollection, type ArticleSort, type ArticleState, type ArticleType } from '@joutio/client/player'
import { useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  ListGroup,
  ListRow,
  ListSummary,
  MagnifyingGlassIcon,
  MobileSheet,
  RadioGroup,
  Screen,
  SectionHeader,
  Skeleton,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { errorText } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import { useCollection } from '../hooks/use-collection'
import { ArticleList } from './article-list'
import { ArticleSheet } from './article-sheet'

const STATES: readonly ArticleState[] = ['ALL', 'EARNED', 'MISSING']
const TYPES: readonly ('ALL' | ArticleType)[] = ['ALL', ...ARTICLE_TYPES]
const SORTS: readonly ArticleSort[] = ['RECENT', 'CLOSEST']

function Choice<Value extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string
  options: readonly { value: Value; label: string }[]
  value: Value
  onChange: (value: Value) => void
}) {
  return (
    <View style={{ gap: tokens.space[4] }}>
      <SectionHeader title={title} />
      <RadioGroup label={title}>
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
 * Tout le Coffre (`coffre.md`), au modèle de Tous les titres. Le serveur sert tout le catalogue d'un coup : recherche, filtres et
 * tri se font sur place.
 */
export function CollectionScreen() {
  const t = useT()
  const [q, setQ] = useState('')
  const [state, setState] = useState<ArticleState>('ALL')
  const [type, setType] = useState<'ALL' | ArticleType>('ALL')
  const [sort, setSort] = useState<ArticleSort>('RECENT')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const { screen, articles, sheet, openArticle } = useCollection()
  const items = filteredCollection(articles, { q, state, type: type === 'ALL' ? undefined : type, sort })
  const count = t(items.length > 1 ? 'collection.countMany' : 'collection.countOne', { count: items.length })
  const filters = [state, type].filter((value) => value !== 'ALL').length
  const reset = () => {
    setState('ALL')
    setType('ALL')
    setSort('RECENT')
  }

  return (
    <Screen
      title={t('collection.title')}
      back={t('nav.profile')}
      onBack={() => router.back()}
      onRefresh={() => screen.refetch()}
      search={{
        value: q,
        onChange: setQ,
        placeholder: t('collection.search'),
        label: t('collection.searchLabel'),
        filter: { label: t('workshop.sortAndFilter'), badge: filters, onPress: () => setFiltersOpen(true) },
      }}
      overlay={
        <>
          <MobileSheet
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
            title={t('workshop.sortAndFilter')}
            action={
              <Button variant="plain" size="S" onPress={reset}>
                {t('topics.reset')}
              </Button>
            }
            footer={
              <Button full onPress={() => setFiltersOpen(false)}>
                {t('titles.show', { count })}
              </Button>
            }
          >
            <View style={{ gap: tokens.space[6] }}>
              <Choice
                title={t('collection.state')}
                options={STATES.map((value) => ({ value, label: t(`collection.state.${value}`) }))}
                value={state}
                onChange={setState}
              />
              <Choice
                title={t('collection.type')}
                options={TYPES.map((value) => ({ value, label: t(`collection.type.${value}`) }))}
                value={type}
                onChange={setType}
              />
              <Choice
                title={t('titles.sort')}
                options={SORTS.map((value) => ({ value, label: t(`collection.sort.${value}`) }))}
                value={sort}
                onChange={setSort}
              />
            </View>
          </MobileSheet>
          <ArticleSheet {...sheet} />
        </>
      }
    >
      <View style={{ flexGrow: 1, gap: tokens.space[2], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[3], paddingBottom: tokens.space[7] }}>
        <ListSummary count={count} sort={t(`collection.sort.${sort}`)} filters={filters} onSort={() => setFiltersOpen(true)} />
        {screen.isPending ? (
          <View style={{ gap: tokens.space[3] }}>
            <Skeleton shape="row" />
            <Skeleton shape="row" />
            <Skeleton shape="row" />
          </View>
        ) : screen.isError ? (
          <EmptyState
            icon={WarningCircleIcon}
            title={t('collection.error')}
            description={errorText(screen.error)}
            action={
              <Button loading={screen.isRefetching} onPress={() => void screen.refetch()}>
                {t('callback.retry')}
              </Button>
            }
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={MagnifyingGlassIcon}
            title={t('collection.notFound')}
            description={t('titles.notFoundText')}
            action={
              <Button
                onPress={() => {
                  reset()
                  setQ('')
                }}
              >
                {t('topics.reset')}
              </Button>
            }
          />
        ) : (
          <ArticleList articles={items} onOpen={openArticle} />
        )}
      </View>
    </Screen>
  )
}
