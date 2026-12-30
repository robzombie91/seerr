import { MediaStatus } from '@server/constants/media';
import type { Results } from '@server/models/Search';

export const defaults = {
  type: '',
  genres: [] as number[],
  language: '',
  from: '',
  to: '',
  availability: '',
  animeSeason: '',
  animeGenres: '',
  showHidden: false,
};
export type Filters = typeof defaults;

export function matches(item: Results, f: Filters, hidden: Set<number>) {
  if (item.mediaType === 'tv' && !f.showHidden && hidden.has(item.id))
    return false;
  if (f.type && item.mediaType !== (f.type === 'anime' ? 'tv' : f.type))
    return false;
  if (item.mediaType === 'person' || item.mediaType === 'collection')
    return !(f.from || f.to || f.language || f.genres.length || f.availability);
  if (f.language && item.originalLanguage !== f.language) return false;
  if (!f.genres.every((id) => item.genreIds?.includes(id))) return false;
  const date =
    item.mediaType === 'movie' ? item.releaseDate : item.firstAirDate;
  const year = Number(date?.slice(0, 4));
  if (
    (f.from || f.to) &&
    (!year || year < Number(f.from) || (f.to && year > Number(f.to)))
  )
    return false;
  const status = item.mediaInfo?.status;
  const available =
    status === MediaStatus.AVAILABLE ||
    status === MediaStatus.PARTIALLY_AVAILABLE;
  const requested =
    item.mediaInfo?.hasActiveRequest ||
    status === MediaStatus.PENDING ||
    status === MediaStatus.PROCESSING;
  switch (f.availability) {
    case 'available':
      return available;
    case 'requested':
      return !!requested;
    case 'missing':
      return !available && !requested && status !== MediaStatus.BLOCKLISTED;
    default:
      return true;
  }
}

export function visibleResults(
  pages: { results: Results[] }[],
  filters: Filters,
  hidden: Set<number>
) {
  const seen = new Set<string>();
  return pages
    .flatMap((page) => page.results)
    .filter((item) => {
      const key = item.mediaType + ':' + item.id;
      if (seen.has(key) || !matches(item, filters, hidden)) return false;
      seen.add(key);
      return true;
    });
}
