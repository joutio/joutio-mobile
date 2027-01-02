import { useEffect, useState } from 'react'
import { View } from 'react-native'
import {
  Button,
  EmptyState,
  FeedFooter,
  ListGroup,
  MagnifyingGlassIcon,
  MobileSheet,
  RandomTopicRow,
  SearchField,
  Skeleton,
  TopicRow,
  tokens,
  WarningCircleIcon,
} from '@/design-system'
import { useDebounced } from '@/shared/hooks/use-debounced'
import { contentOfPages } from '@joutio/client/core'
import { useTopicsScreen, type TopicItem } from '@joutio/client/topics'
import { feedFooterProps, loadMoreOptions, pagedQuery } from '@/shared/utils/paging'
import { useT } from '@/lib/i18n'
import { errorText } from '@/lib/errors'

/**
 * Choix d'un sujet en grande feuille : recherche fixe, catalogue en `TopicRow` paginé (écran Sujets) et `FeedFooter`.
 * Partagée par « Défier un joueur » et « Créer un salon privé ».
 */
export function TopicPickerSheet({
  open,
  onClose,
  title,
  subtitle,
  busy = false,
  onPick,
  onRandom,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  /** Envoi en cours : les lignes ne répondent plus. */
  busy?: boolean
  onPick: (topic: TopicItem) => void
  /** « Sujet au hasard » en tête, tant que rien n'est cherché. */
  onRandom?: () => void
}) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string>()
  const search = useDebounced(query.trim())
  // La lecture attend que la feuille soit arrivée : l'animation passe avant le réseau.
  const [presented, setPresented] = useState(false)
  const topics = useTopicsScreen({ q: search || undefined }, { enabled: presented })
  const list = contentOfPages(topics.data?.pages, (page) => page.topics)
  const paged = pagedQuery(topics, (page) => page.topics)

  // Vidée à l'ouverture, comme le lab.
  useEffect(() => {
    if (open) setQuery('')
  }, [open])

  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle ?? t('player.pickTopic')}
      tall
      onDidPresent={() => setPresented(true)}
      onDismissed={() => setPresented(false)}
      loadMore={loadMoreOptions(paged)}
      stickyHeader={<SearchField value={query} onChange={setQuery} placeholder={t('topics.search')} label={t('topics.search')} />}
    >
      {topics.isPending ? (
        <View accessibilityLabel={t('home.loading')} style={{ gap: tokens.space[3] }}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} shape="row" style={{ height: 64 }} />
          ))}
        </View>
      ) : topics.isError ? (
        <EmptyState
          icon={WarningCircleIcon}
          title={t('topics.errorTitle')}
          description={errorText(topics.error)}
          action={
            <Button loading={topics.isRefetching} onPress={() => void topics.refetch()}>
              {t('callback.retry')}
            </Button>
          }
        />
      ) : list.length === 0 ? (
        <EmptyState icon={MagnifyingGlassIcon} title={t('topics.emptyTitle')} description={t('player.noTopicText')} />
      ) : (
        <View style={{ gap: tokens.space[4] }}>
          <ListGroup>
            {onRandom && search === '' && <RandomTopicRow disabled={busy} onPress={onRandom} />}
            {list.map((topic, index) => (
              <TopicRow
                key={topic.topicId}
                title={topic.name}
                official={topic.official}
                category={topic.category}
                pictogram={topic.pictogramUrl ?? undefined}
                image={topic.bannerUrl ?? undefined}
                last={index === list.length - 1}
                loading={busy && picked === topic.topicId}
                onPress={
                  busy
                    ? undefined
                    : () => {
                        setPicked(topic.topicId)
                        onPick(topic)
                      }
                }
              />
            ))}
          </ListGroup>
          <FeedFooter {...feedFooterProps(paged)} endLabel={t('topics.end')} />
        </View>
      )}
    </MobileSheet>
  )
}
