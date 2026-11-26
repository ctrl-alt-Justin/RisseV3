import { useQueryClient, type FetchQueryOptions, type QueryKey } from '@tanstack/react-query'

/**
 * Start loading a page's data as soon as the pointer or keyboard reaches its
 * link, so it's usually ready (or nearly) by the time of the click. Uses the
 * query cache, so data that's still fresh isn't fetched again.
 *
 *   const prefetch = usePrefetch()
 *   <Link {...prefetch(() => classDetailQuery(id))} />
 */
export function usePrefetch() {
  const qc = useQueryClient()
  return <TData, TKey extends QueryKey>(options: () => FetchQueryOptions<TData, Error, TData, TKey>) => {
    const go = () => void qc.prefetchQuery(options())
    return { onMouseEnter: go, onFocus: go, onTouchStart: go }
  }
}
