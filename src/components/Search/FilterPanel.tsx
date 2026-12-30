import AnimeFilters from '@app/components/Discover/FilterSlideover/AnimeFilters';
import type { Language } from '@server/lib/settings';
import { useState } from 'react';
import useSWR from 'swr';
import { defaults, type Filters } from './filters';

type Genre = { id: number; name: string };
export default function FilterPanel({
  value: f,
  change,
}: {
  value: Filters;
  change: (next: Filters) => void;
}) {
  const [open, setOpen] = useState(false);
  const { data: movies = [] } = useSWR<Genre[]>(
    open ? '/api/v1/genres/movie' : null
  );
  const { data: series = [] } = useSWR<Genre[]>(
    open ? '/api/v1/genres/tv' : null
  );
  const { data: languages = [] } = useSWR<Language[]>(
    open ? '/api/v1/languages' : null
  );
  const genres = [
    ...new Map(
      [
        ...(f.type === 'tv' ? [] : movies),
        ...(f.type === 'movie' ? [] : series),
      ].map((g) => [g.id, g])
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const update = (patch: Partial<Filters>) => change({ ...f, ...patch });
  const anime = f.type === 'anime';
  const count = [
    f.type,
    f.from || f.to,
    f.availability,
    f.language,
    f.genres.length,
    f.animeSeason,
    f.animeGenres,
    f.showHidden,
  ].filter(Boolean).length;
  const invalid = !!(f.from && f.to && Number(f.from) > Number(f.to));
  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          className="rounded-md bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500"
          aria-expanded={open}
          aria-controls="search-filters"
          onClick={() => setOpen(!open)}
        >
          Filters{count ? ' (' + count + ')' : ''}
        </button>
        {count > 0 && (
          <button
            type="button"
            className="text-sm text-indigo-200 underline"
            onClick={() => change(defaults)}
          >
            Clear filters
          </button>
        )}
        {!open && count > 0 && (
          <span className="text-sm text-gray-300">
            Filters stay on as you search.
          </span>
        )}
      </div>
      <div id="search-filters" hidden={!open}>
        <div className="mt-3 grid gap-4 rounded-lg border border-gray-700 bg-gray-800 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-2">
            Media type
            <select
              value={f.type}
              onChange={(e) => {
                const type = e.target.value;
                if (type === 'person')
                  change({ ...defaults, type, showHidden: f.showHidden });
                else
                  update({
                    type,
                    genres: [],
                    animeSeason: '',
                    animeGenres: '',
                    language: type === 'anime' ? '' : f.language,
                  });
              }}
            >
              <option value="">All types</option>
              <option value="movie">Movies</option>
              <option value="tv">TV series</option>
              <option value="anime">Anime series</option>
              <option value="person">People</option>
            </select>
          </label>
          {f.type !== 'person' && (
            <>
              <label className="flex flex-col gap-2">
                Availability
                <select
                  value={f.availability}
                  onChange={(e) => update({ availability: e.target.value })}
                >
                  <option value="">Any status</option>
                  <option value="available">
                    Available (including partial)
                  </option>
                  <option value="requested">Requested</option>
                  <option value="missing">Missing and unrequested</option>
                </select>
              </label>
              <label className="flex flex-col gap-2">
                Original language
                <select
                  disabled={anime}
                  value={anime ? 'ja' : f.language}
                  onChange={(e) => update({ language: e.target.value })}
                >
                  {anime ? (
                    <option value="ja">Japanese</option>
                  ) : (
                    <>
                      <option value="">All languages</option>
                      {[...languages]
                        .sort((a, b) =>
                          a.english_name.localeCompare(b.english_name)
                        )
                        .map((l) => (
                          <option key={l.iso_639_1} value={l.iso_639_1}>
                            {l.english_name}
                          </option>
                        ))}
                    </>
                  )}
                </select>
              </label>
              <div>
                <div className="flex gap-3">
                  {(['from', 'to'] as const).map((key) => (
                    <label
                      key={key}
                      className="flex min-w-0 flex-1 flex-col gap-2"
                    >
                      {key === 'from' ? 'First release from' : 'Through'}
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Year"
                        maxLength={4}
                        value={f[key]}
                        onChange={(e) =>
                          update({ [key]: e.target.value.replace(/\D/g, '') })
                        }
                      />
                    </label>
                  ))}
                </div>
                {invalid && (
                  <p role="alert" className="mt-2 text-sm text-red-300">
                    The first year must be earlier than or equal to the last.
                  </p>
                )}
              </div>
              {anime ? (
                <div className="sm:col-span-2">
                  <AnimeFilters
                    animeSeason={f.animeSeason}
                    animeGenres={f.animeGenres}
                    onChange={(items) =>
                      update({
                        ...('animeSeason' in items
                          ? { animeSeason: items.animeSeason || '' }
                          : {}),
                        animeGenres:
                          items.animeGenres === 'all'
                            ? ''
                            : items.animeGenres || '',
                      })
                    }
                  />
                  <p className="mt-2 text-sm text-gray-300">
                    Seasons include continuing shows. Leave both years blank to
                    include earlier premieres.
                  </p>
                </div>
              ) : (
                <div className="sm:col-span-2">
                  <label className="flex flex-col gap-2">
                    Genres · match all
                    <select
                      value=""
                      onChange={(e) =>
                        update({
                          genres: [...f.genres, Number(e.target.value)],
                        })
                      }
                    >
                      <option value="">Add a genre…</option>
                      {genres.map((g) => (
                        <option
                          key={g.id}
                          value={g.id}
                          disabled={f.genres.includes(g.id)}
                        >
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {f.genres.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className="rounded-full bg-indigo-900 px-3 py-1 text-sm"
                        onClick={() =>
                          update({ genres: f.genres.filter((x) => x !== id) })
                        }
                      >
                        {genres.find((g) => g.id === id)?.name} ×
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {f.type !== 'movie' && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={f.showHidden}
                    onChange={(e) => update({ showHidden: e.target.checked })}
                  />{' '}
                  Include Not Interested series
                </label>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
