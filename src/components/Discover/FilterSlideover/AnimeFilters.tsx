import type { FilterOptions } from '@app/components/Discover/constants';
import { useBatchUpdateQueryParams } from '@app/hooks/useUpdateQueryParams';
import groups from '@server/lib/anime/groups.json';

const seasons = ['Winter', 'Spring', 'Summer', 'Fall'];
const ranges = ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'];
const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-');
const labels = new Map(
  Object.values(groups)
    .flat()
    .map((name) => [slug(name), name])
);
const years = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i).map((year) => (
    <optgroup label={String(year)} key={year}>
      {seasons.map((season, index) => (
        <option key={season} value={year + '-' + season.toLowerCase()}>
          {season} {year} · {ranges[index]}
        </option>
      ))}
    </optgroup>
  ));

export default function AnimeFilters({
  animeSeason,
  animeGenres,
  onChange,
}: FilterOptions & {
  onChange?: (items: Record<string, string | undefined>) => void;
}) {
  const updateRoute = useBatchUpdateQueryParams({});
  const change = onChange ?? updateRoute;
  const current = new Date().getFullYear();
  const selected = (animeGenres || '')
    .split('~')
    .filter((key) => labels.has(key));
  const update = (items: string[]) =>
    change({
      animeGenres: items.join('~') || (animeSeason ? undefined : 'all'),
    });
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-indigo-400/30 bg-indigo-500/10 p-4">
      <label className="font-semibold text-gray-100" htmlFor="anime-season">
        Anime season
      </label>
      <select
        id="anime-season"
        value={animeSeason || ''}
        onChange={({ target: { value } }) =>
          change({
            animeSeason: value || undefined,
            animeGenres: selected.join('~') || (value ? undefined : 'all'),
            ...(value
              ? { firstAirDateGte: undefined, firstAirDateLte: undefined }
              : {}),
          })
        }
      >
        <option value="">All seasons</option>
        {years(current - 2, current + 2)}
        <option disabled value="archive">
          Earlier years
        </option>
        {years(1950, current - 3)}
      </select>
      <label className="font-semibold text-gray-100" htmlFor="anime-genres">
        Anime genres
      </label>
      <select
        id="anime-genres"
        value=""
        onChange={(e) => {
          if (e.target.value) update([...selected, e.target.value]);
        }}
      >
        <option value="">
          {selected.length ? 'Add genre…' : 'All genres'}
        </option>
        {Object.entries(groups).map(([group, names]) => (
          <optgroup label={group} key={group}>
            {names.map((name) => (
              <option
                key={name}
                value={slug(name)}
                disabled={selected.includes(slug(name))}
              >
                {name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {selected.map((key) => (
            <button
              key={key}
              type="button"
              className="rounded-full border border-indigo-400 bg-indigo-900 px-3 py-1 text-sm text-indigo-100"
              aria-label={'Remove ' + labels.get(key)}
              onClick={() => update(selected.filter((x) => x !== key))}
            >
              {labels.get(key)} ×
            </button>
          ))}
          {selected.length > 1 && (
            <span className="text-sm text-gray-400">Matches all</span>
          )}
          <button
            type="button"
            className="text-sm text-indigo-200 underline"
            onClick={() => update([])}
          >
            Clear genres
          </button>
        </div>
      )}
    </div>
  );
}
