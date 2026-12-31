import { COLLECTION_PREVIEW, filteredCollection } from '@joutio/client/player'
import { Button, EmptyState, ListGroup, ListRow, SectionHeader, Skeleton, TabScrollView, tokens, WarningCircleIcon } from '@/design-system'
import { errorText } from '@/lib/errors'
import { useT } from '@/lib/i18n'
import { router } from '@/shared/navigation/router'
import type { useCollection } from '../hooks/use-collection'
import { ArticleList } from './article-list'

/** Onglet Coffre (`profil.md` § 2) : les derniers articles gagnés, puis les plus proches de l'être. */
export function CollectionTab({ collection: { screen, articles, openArticle } }: { collection: ReturnType<typeof useCollection> }) {
  const t = useT()
  return (
    <TabScrollView
      contentContainerStyle={{ gap: tokens.space[4], paddingHorizontal: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[7] }}
    >
      {screen.isPending ? (
        <>
          <Skeleton shape="row" />
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </>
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
      ) : (
        <>
          <SectionHeader
            title={t('collection.rewards')}
            action={
              articles.length > COLLECTION_PREVIEW ? (
                <Button variant="plain" size="S" onPress={() => router.push('/profile/collection')}>
                  {t('home.seeAll')}
                </Button>
              ) : undefined
            }
          />
          <ArticleList articles={filteredCollection(articles).slice(0, COLLECTION_PREVIEW)} onOpen={openArticle} />
          {articles.length > COLLECTION_PREVIEW && (
            <ListGroup surface="surface">
              <ListRow label={t('home.seeAll')} last onPress={() => router.push('/profile/collection')} />
            </ListGroup>
          )}
        </>
      )}
    </TabScrollView>
  )
}
