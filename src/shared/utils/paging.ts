import type { SearchResponse } from '@joutio/client/core'
import type { FeedFooterState, LoadMoreOptions } from '@/design-system'

/** Ce que `FeedFooter` et `DragToLoadMore` lisent d'une liste paginée (`useInfiniteQuery` ou `clientSource`). */
export interface PagedSource {
  hasNextPage: boolean
  isFetchingNextPage: boolean
  isFetchNextPageError: boolean
  fetchNextPage: () => unknown
  /** Pages affichées (`data.pages.length`). */
  pages: number
  /** Éléments qui suivent la dernière page affichée. */
  remaining: number
  resetKey?: unknown
}

type Page = Pick<SearchResponse<unknown>, 'pageNumber' | 'pageSize' | 'totalElements'>

/** Compté depuis le rang de la dernière page lue : les premières peuvent avoir quitté la mémoire (`MAX_PAGES`). */
const remainingAfter = ({ pageNumber, pageSize, totalElements }: Page) => Math.max(0, totalElements - (pageNumber + 1) * pageSize)

/** Une `useInfiniteQuery` vue comme `PagedSource` ; `pageOf` est celui de `contentOfPages`. */
export function pagedQuery<S>(
  query: {
    hasNextPage: boolean
    isFetchingNextPage: boolean
    isFetchNextPageError: boolean
    fetchNextPage: () => unknown
    data?: { pages: S[] }
  },
  pageOf: (screen: S) => Page,
): PagedSource {
  const last = query.data?.pages.at(-1)
  return {
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    isFetchNextPageError: query.isFetchNextPageError,
    fetchNextPage: query.fetchNextPage,
    pages: query.data?.pages.length ?? 0,
    remaining: last === undefined ? 0 : remainingAfter(pageOf(last)),
    resetKey: query.data?.pages[0],
  }
}

/** État du pied : erreur de la suite, chargement, suite disponible ou fin. */
export function feedState(source: PagedSource): FeedFooterState {
  return source.isFetchNextPageError ? 'error' : source.isFetchingNextPage ? 'loading' : source.hasNextPage ? 'more' : 'end'
}

/** Props communes de `FeedFooter` (hors libellés). */
export function feedFooterProps(source: PagedSource) {
  return {
    state: feedState(source),
    pages: source.pages,
    remaining: source.remaining,
    onLoadMore: () => source.fetchNextPage(),
    onRetry: () => source.fetchNextPage(),
  }
}

/** Options de `DragToLoadMore` / `loadMore` (écran, feuille). */
export function loadMoreOptions(source: PagedSource): LoadMoreOptions {
  return {
    enabled: source.hasNextPage && !source.isFetchNextPageError,
    resetKey: source.resetKey,
    loading: source.isFetchingNextPage,
    onLoadMore: () => source.fetchNextPage(),
  }
}

/** Une liste déjà en mémoire, montrée par pages que l'écran tient (`pages`, `setPages`), vue comme `PagedSource`. */
export function clientSource(pages: number, setPages: (update: (current: number) => number) => void, remaining: number): PagedSource {
  return {
    hasNextPage: remaining > 0,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    fetchNextPage: () => setPages((current) => current + 1),
    pages,
    remaining,
  }
}
