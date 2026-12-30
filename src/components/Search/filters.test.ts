import { MediaStatus } from '@server/constants/media';
import type { Results } from '@server/models/Search';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaults, visibleResults, type Filters } from './filters';

const show = {
  id: 7,
  mediaType: 'tv',
  originalLanguage: 'ja',
  firstAirDate: '2025-10-01',
  genreIds: [16, 35],
} as Results;
const movie = {
  id: 7,
  mediaType: 'movie',
  originalLanguage: 'en',
  releaseDate: '2027-01-01',
  genreIds: [16],
} as Results;
const person = { id: 7, mediaType: 'person' } as Results;
const find = (
  f: Partial<Filters>,
  hidden: number[] = [],
  items = [show, movie, person]
) =>
  visibleResults(
    [{ results: [] }, { results: items }, { results: items }],
    { ...defaults, ...f },
    new Set(hidden)
  );
test('later pages, duplicate rows and shared TMDB IDs', () => {
  assert.deepEqual(find({}), [show, movie, person]);
  assert.deepEqual(find({ type: 'person' }), [person]);
  assert.deepEqual(find({ type: 'movie' }), [movie]);
  assert.deepEqual(find({ type: 'tv' }), [show]);
  assert.deepEqual(find({}, [7]), [movie, person]);
  assert.deepEqual(find({ showHidden: true }, [7]), [show, movie, person]);
});
test('matches every genre, original language and inclusive premiere years', () => {
  assert.deepEqual(
    find({ genres: [16, 35], from: '2025', to: '2025', language: 'ja' }),
    [show]
  );
  assert.deepEqual(find({ from: '2026', to: '2027' }), [movie]);
  assert.deepEqual(find({ from: '2027', to: '2025' }), []);
  assert.deepEqual(find({ genres: [35], language: 'en' }), []);
});
test('availability, outstanding requests and missing titles', () => {
  const partial = {
    ...show,
    mediaInfo: {
      status: MediaStatus.PARTIALLY_AVAILABLE,
      hasActiveRequest: true,
    },
  } as Results;
  const pending = {
    ...movie,
    mediaInfo: { status: MediaStatus.PENDING },
  } as Results;
  assert.deepEqual(
    find({ availability: 'requested' }, [], [partial, pending]),
    [partial, pending]
  );
  assert.deepEqual(
    find({ availability: 'available' }, [], [partial, pending]),
    [partial]
  );
  assert.deepEqual(
    find({ availability: 'missing' }, [], [partial, movie, person]),
    [movie]
  );
});
