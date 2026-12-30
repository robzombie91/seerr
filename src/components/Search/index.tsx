import Header from '@app/components/Common/Header';
import ListView from '@app/components/Common/ListView';
import PageTitle from '@app/components/Common/PageTitle';
import type { BaseSearchResult } from '@app/hooks/useDiscover';
import useHiddenSeries from '@app/hooks/useHiddenSeries';
import defineMessages from '@app/utils/defineMessages';
import type { Results } from '@server/models/Search';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { useIntl } from 'react-intl';
import useSWRInfinite from 'swr/infinite';
import FilterPanel from './FilterPanel';
import { defaults, visibleResults } from './filters';

const messages = defineMessages('components.Search', {
  search: 'Search',
  searchresults: 'Search Results',
});

const Search = () => {
  const intl = useIntl();
  const router = useRouter();
  const [filters, change] = useState(defaults);
  const hidden = useHiddenSeries();
  const query = String(router.query.query ?? '');
  const { data, error, size, setSize, isValidating, mutate } = useSWRInfinite<
    BaseSearchResult<Results>
  >(
    (index, previous) => {
      if (!query || (previous && index >= previous.totalPages)) return null;
      const params = new URLSearchParams({ query, page: String(index + 1) });
      if (filters.type === 'anime') {
        params.set('animeGenres', filters.animeGenres || 'all');
        if (filters.animeSeason) params.set('animeSeason', filters.animeSeason);
      }
      return '/api/v1/search?' + params;
    },
    {
      initialSize: 3,
      revalidateFirstPage: false,
      revalidateOnFocus: false,
      dedupingInterval: 30000,
    }
  );
  const titles = visibleResults(data ?? [], filters, hidden.ids);
  const more = !!data?.length && data.length < (data.at(-1)?.totalPages ?? 0);
  const fetchMore = () => {
    if (more && !isValidating && !error) void setSize(size + 1);
  };
  return (
    <>
      <PageTitle title={intl.formatMessage(messages.search)} />
      <div className="mb-5 mt-1">
        <Header>{intl.formatMessage(messages.searchresults)}</Header>
      </div>
      <FilterPanel value={filters} change={change} />
      {hidden.error && !filters.showHidden && (
        <p role="alert">
          Could not load hidden series.{' '}
          <button className="underline" onClick={() => void hidden.retry()}>
            Retry
          </button>
        </p>
      )}
      {error && (
        <p role="alert">
          Could not load search results.{' '}
          <button className="underline" onClick={() => void mutate()}>
            Retry
          </button>
        </p>
      )}
      <ListView
        items={titles}
        isEmpty={!!data && !titles.length && !more && !error && !isValidating}
        isLoading={isValidating && !error}
        isReachingEnd={!more || !!error || !titles.length}
        onScrollBottom={fetchMore}
      />
      {more && !isValidating && !error && (
        <div className="my-6 text-center">
          {!titles.length && (
            <p className="mb-3 text-gray-300">
              No matches in the first {data?.length} pages.
            </p>
          )}
          <button
            type="button"
            className="rounded-md bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-500"
            onClick={() => void setSize(size + 3)}
          >
            Search more results
          </button>
        </div>
      )}
    </>
  );
};
export default Search;
