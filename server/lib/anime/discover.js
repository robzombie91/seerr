'use strict';
const mapping = require('./anime-map.json'); // Fribb/anime-lists, TV and ONA only
const index = require('./genre-index.json');
const {
  allowed,
  fields,
  classify,
  matches,
  verify,
} = require('./classification');
// The unranked index is only a shortlist. Never return a tag match from it alone.
const candidatesBySeries = new Map(),
  entriesBySeries = new Map();
for (const [ani, id] of Object.entries(mapping)) {
  const tags = candidatesBySeries.get(id) || new Set();
  for (const g of index[ani] || []) tags.add(g);
  candidatesBySeries.set(id, tags);
  const entries = entriesBySeries.get(id) || [];
  entries.push(Number(ani));
  entriesBySeries.set(id, entries);
}
const known = new Set(Object.values(mapping));
const seriesMap = { ...mapping, ...require('./catalog-tv.json') };
const cache = new Map();
function cached(key, ms, fn) {
  const old = cache.get(key);
  if (old && old.until > Date.now()) return old.value;
  const value = Promise.resolve()
    .then(fn)
    .catch((err) => {
      cache.delete(key);
      throw err;
    });
  cache.set(key, { value, until: Date.now() + ms });
  if (cache.size > 128) cache.delete(cache.keys().next().value);
  return value;
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function pool(items, fn) {
  const out = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(5, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
        await pause(110);
      }
    })
  );
  return out;
}
function windowFor(key) {
  const [y, q] = key.split('-'),
    year = Number(y),
    month = ['winter', 'spring', 'summer', 'fall'].indexOf(q) * 3;
  if (month < 0 || !Number.isInteger(year)) throw Error('Invalid quarter');
  return {
    year,
    season: q.toUpperCase(),
    month,
    start: Date.UTC(year, month, 1),
    end: Date.UTC(year, month + 3, 1),
  };
}
function belongs(m, w) {
  if (!['NOT_YET_RELEASED', 'RELEASING', 'FINISHED'].includes(m.status))
    return false;
  const d = m.startDate || {};
  if (d.year && d.year !== w.year) return false;
  if (d.month)
    return d.year === w.year && d.month > w.month && d.month <= w.month + 3;
  return m.season === w.season && m.seasonYear === w.year;
}
function schedule(key) {
  return cached('list:' + key, 3 * 3600000, async () => {
    const w = windowFor(key),
      items = new Map();
    // AniList FuzzyDateInt uses YYYYMM00 for an announced month without a day.
    const low = w.year * 10000 + (w.month + 1) * 100 - 1,
      high = w.year * 10000 + (w.month + 3) * 100 + 32;
    for (const criterion of [
      'startDate_greater:' + low + ',startDate_lesser:' + high,
      'season:' + w.season + ',seasonYear:' + w.year,
    ]) {
      for (let page = 1; page <= 20; page++) {
        const query = `query($p:Int){
 Page(page:$p,perPage:50){pageInfo{hasNextPage}
 media(type:ANIME,${criterion},countryOfOrigin:"JP",format_in:[TV,TV_SHORT,ONA],isAdult:false,sort:ID){
 id ${fields} status season seasonYear startDate{year month day} title{native english romaji}
 relations{edges{relationType node{id title{native}}}}
 }}}`;
        const r = await fetch('https://graphql.anilist.co', {
          method: 'POST',
          signal: AbortSignal.timeout(10000),
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ query, variables: { p: page } }),
        });
        if (!r.ok) throw Error('Anime schedule unavailable: ' + r.status);
        const result = (await r.json()).data.Page;
        for (const m of result.media) if (belongs(m, w)) items.set(m.id, m);
        if (!result.pageInfo.hasNextPage) break;
      }
    }
    return [...items.values()];
  });
}
const norm = (s) =>
  (s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
// Compare direct sequels after removing season and cour numbering only.
const stem = (s) =>
  norm(s).replace(
    /(?:(?:第|season)?[0-9]+(?:st|nd|rd|th)?(?:season|シーズン|期|クール|部)?)+$/u,
    ''
  );
const anime = (x) =>
  x &&
  !x.adult &&
  x.original_language === 'ja' &&
  x.origin_country?.includes('JP') &&
  x.genre_ids?.includes(16);
function ongoing(episodes, start, end) {
  const dates = episodes
    .filter((e) => e.season_number > 0 && e.episode_number > 0 && e.air_date)
    .map((e) => Date.parse(e.air_date))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const i = dates.findIndex((t) => t >= start && t < end);
  return (
    i > 0 && dates[i - 1] < start && dates[i] - dates[i - 1] <= 35 * 86400000
  );
}
async function continues(tmdb, id, language, start, end) {
  if (!known.has(id)) return false;
  const info = await tmdb.getTvShowDetails({ tvId: id, language });
  const seasons = (info.seasons || [])
    .filter(
      (s) => s.season_number > 0 && s.air_date && Date.parse(s.air_date) < start
    )
    .sort((a, b) => b.air_date.localeCompare(a.air_date));
  if (!seasons.length) return false;
  const season = await tmdb.getTvSeason({
    tvId: id,
    seasonNumber: seasons[0].season_number,
    language,
  });
  return ongoing(season.episodes || [], start, end);
}
async function collect(tmdb, o) {
  const { year, start, end } = windowFor(o.animeSeason);
  const dates = {
    airDateGte: new Date(start).toISOString().slice(0, 10),
    airDateLte: new Date(end - 1).toISOString().slice(0, 10),
  };
  const [list, first] = await Promise.all([
    schedule(o.animeSeason),
    tmdb.getDiscoverTv({ ...o, ...dates, page: 1 }),
  ]);
  const pages = await pool(
    Array.from(
      { length: Math.max(0, Math.min(first.total_pages, 500) - 1) },
      (_, i) => i + 2
    ),
    (page) => tmdb.getDiscoverTv({ ...o, ...dates, page })
  );
  const candidates = new Map(
    [first, ...pages]
      .flatMap((p) => p.results)
      .filter(anime)
      .map((x) => [x.id, x])
  );
  const confirmed = new Set(),
    unmatched = [],
    seasonTags = new Map();
  function accept(id, m) {
    confirmed.add(id);
    const entries = seasonTags.get(id) || [];
    entries.push(classify(m));
    seasonTags.set(id, entries);
  }
  for (const m of list) {
    let id = seriesMap[m.id];
    if (!id && m.title.native) {
      const exact = [...candidates.values()].filter(
        (x) => norm(x.original_name) === norm(m.title.native)
      );
      if (exact.length === 1) id = exact[0].id;
    }
    if (!id) {
      const prior = m.relations.edges.filter(
        (e) =>
          e.relationType === 'PREQUEL' &&
          seriesMap[e.node.id] &&
          stem(e.node.title.native).length >= 3 &&
          norm(m.title.native).startsWith(stem(e.node.title.native))
      );
      if (prior.length === 1) id = seriesMap[prior[0].node.id];
    }
    if (id) accept(id, m);
    else unmatched.push(m);
  }
  const extraFilters =
    Object.entries(o).some(
      ([k, v]) =>
        ![
          'sortBy',
          'page',
          'language',
          'animeSeason',
          'originalLanguage',
          'genre',
        ].includes(k) &&
        v != null &&
        v !== ''
    ) || o.genre !== '16';
  // Only add catalog matches outside the discovery pool when no additional TMDB filters apply.
  if (!extraFilters) {
    await pool(
      unmatched.filter((m) => m.title.native),
      async (m) => {
        const res = await tmdb.searchTvShows({
          query: m.title.native,
          language: o.language,
          year: +year,
        });
        const hits = res.results.filter(
          (x) =>
            anime(x) &&
            norm(x.original_name) === norm(m.title.native) &&
            Date.parse(x.first_air_date) >= start &&
            Date.parse(x.first_air_date) < end
        );
        if (hits.length === 1) {
          accept(hits[0].id, m);
          candidates.set(hits[0].id, hits[0]);
        }
      }
    );
    await pool(
      [...confirmed].filter((id) => !candidates.has(id)),
      async (id) => {
        try {
          const x = await tmdb.getTvShowDetails({
            tvId: id,
            language: o.language,
          });
          const result = { ...x, genre_ids: x.genres.map((g) => g.id) };
          if (anime(result) && x.status !== 'Canceled')
            candidates.set(id, result);
        } catch {}
      }
    );
  }
  await pool(
    [...candidates.keys()].filter((id) => !confirmed.has(id)),
    async (id) => {
      try {
        if (await continues(tmdb, id, o.language, start, end))
          confirmed.add(id);
      } catch {}
    }
  );
  const rows = [...candidates.values()].filter((x) => confirmed.has(x.id));
  const [field, direction] = (o.sortBy || 'popularity.desc').split('.');
  const sign = direction === 'asc' ? 1 : -1;
  rows.sort(
    (a, b) =>
      sign *
        (typeof a[field] === 'number'
          ? a[field] - b[field]
          : String(a[field] || '').localeCompare(String(b[field] || ''))) ||
      a.id - b.id
  );
  return rows.map(
    ({ seasons, genres, networks, production_companies, ...x }) => ({
      ...x,
      animeTags: seasonTags.get(x.id),
    })
  );
}
module.exports = async (tmdb, opts) => {
  const page = Math.max(1, Number(opts.page) || 1);
  const { animeGenres, ...base } = opts;
  const selected =
    animeGenres && animeGenres !== 'all' ? animeGenres.split('~') : [];

  if (selected.some((key) => !allowed.has(key)))
    return { page, results: [], total_pages: 0, total_results: 0 };
  const key = JSON.stringify([tmdb.discoverRegion, { ...base, page: 1 }]);
  if (!base.animeSeason) return browse(tmdb, base, page, key, selected);
  const rows = await seasonalRows(tmdb, base, key, selected);
  return {
    page,
    results: rows.slice((page - 1) * 20, page * 20),
    total_results: rows.length,
    total_pages: Math.ceil(rows.length / 20),
  };
};
module.exports.ongoing = ongoing;

Object.assign(module.exports, { windowFor, belongs });
// Cache the ordered TMDB pages across genre combinations. Gather enough
// matches for the requested page plus a lookahead for Seerr's infinite scroll.
async function browse(tmdb, base, page, key, selected) {
  const ids = new Set(
    [...candidatesBySeries]
      .filter(([, tags]) => selected.every((key) => tags.has(key)))
      .map(([id]) => id)
  );
  const state = await cached('catalog:' + key, 1800000, async () => ({
    pages: new Map(),
  }));
  const get = (n) => {
    if (!state.pages.has(n))
      state.pages.set(
        n,
        tmdb.getDiscoverTv({ ...base, page: n }).catch((e) => {
          state.pages.delete(n);
          throw e;
        })
      );
    return state.pages.get(n);
  };
  let n = 1,
    last = 1;
  const rows = [],
    seen = new Set();
  while (n <= last && rows.length <= page * 20 && seen.size < ids.size) {
    const pages = await Promise.all(
      Array.from({ length: Math.min(4, last - n + 1) }, () => get(n++))
    );
    const batch = [];
    for (const data of pages) {
      last = Math.min(data.total_pages, 500);
      for (const x of data.results) {
        if (!ids.has(x.id) || seen.has(x.id) || !anime(x)) continue;
        seen.add(x.id);
        batch.push(x);
      }
    }
    if (selected.length) {
      const accepted = await verify(
        batch.map((x) => x.id),
        entriesBySeries,
        selected
      );
      rows.push(...batch.filter((x) => accepted.has(x.id)));
    } else rows.push(...batch);
    if (n <= last && rows.length <= page * 20 && !state.pages.has(n))
      await pause(165);
  }
  return {
    page,
    results: rows.slice((page - 1) * 20, page * 20),
    total_results: rows.length,
    total_pages: Math.ceil(rows.length / 20),
  };
}

async function seasonalRows(tmdb, base, key, selected) {
  const all = await cached(key, 1800000, () => collect(tmdb, base));
  const ongoingIds = all.filter((x) => !x.animeTags).map((x) => x.id);
  const continuing = selected.length
    ? await verify(
        ongoingIds,
        entriesBySeries,
        selected,
        windowFor(base.animeSeason)
      )
    : new Set();
  const rows = all.filter(
    (x) => matches(x.animeTags, selected) || continuing.has(x.id)
  );
  return rows;
}

// Intersect a ranked search page with the same broadcast window as Discover.
// Without a season, verify just the series returned by this search.
module.exports.searchIds = async (
  tmdb,
  rows,
  { animeSeason, animeGenres, language }
) => {
  const candidates = rows.filter((x) => x.media_type === 'tv' && anime(x));
  const selected =
    animeGenres && animeGenres !== 'all' ? animeGenres.split('~') : [];
  if (!candidates.length || selected.some((key) => !allowed.has(key)))
    return new Set();
  if (animeSeason) {
    const base = {
      page: 1,
      language,
      genre: '16',
      originalLanguage: 'ja',
      animeSeason,
    };
    const key = JSON.stringify([tmdb.discoverRegion, base]);
    const season = await seasonalRows(tmdb, base, key, selected);
    return new Set(season.map((x) => x.id));
  }
  const ids = candidates.map((x) => x.id).filter((id) => known.has(id));
  return selected.length
    ? verify(ids, entriesBySeries, selected)
    : new Set(ids);
};
