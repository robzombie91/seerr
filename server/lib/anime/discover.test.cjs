const test = require('node:test');
const assert = require('node:assert/strict');
const discover = require('./discover.js');
const { windowFor, belongs, ongoing } = discover;

test('premiere dates override season labels, including year boundaries', () => {
  const quarters = ['winter', 'spring', 'summer', 'fall'].map((s) =>
    windowFor('2026-' + s)
  );
  for (let month = 1; month <= 12; month++) {
    const m = {
      status: 'FINISHED',
      season: 'WINTER',
      seasonYear: 2027,
      startDate: { year: 2026, month },
    };
    assert.deepEqual(
      quarters.filter((w) => belongs(m, w)),
      [quarters[Math.floor((month - 1) / 3)]]
    );
    assert.equal(belongs(m, windowFor('2027-winter')), false);
  }
  assert.equal(quarters[3].end, windowFor('2027-winter').start);
  assert.equal(
    belongs(
      { status: 'CANCELLED', season: 'WINTER', seasonYear: 2027 },
      windowFor('2027-winter')
    ),
    false
  );
});
test('regular broadcasts carry over, specials and unconfirmed returns do not', () => {
  const { start, end } = windowFor('2027-winter');
  const check = (day, season = 1) =>
    ongoing(
      ['2026-12-27', day].map((air_date, i) => ({
        air_date,
        season_number: season,
        episode_number: i + 1,
      })),
      start,
      end
    );
  assert.ok(check('2027-01-03'));
  assert.ok(!check('2027-01-03', 0));
  assert.ok(!check('2027-03-15'));
  assert.ok(!check(null));
});
test('genre combinations match all selected tags and exclude unrelated TV', async (t) => {
  const mapping = require('./anime-map.json');
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const { ids } = JSON.parse(options.body).variables;
    const media = ids.map((id) => ({
      id,
      status: 'FINISHED',
      genres: mapping[id] === 63926 ? ['Action', 'Comedy'] : ['Mystery'],
      tags: [],
    }));
    return Response.json({ data: { Page: { media } } });
  });
  const rows = [63926, 30983, 99999999].map((id) => ({
    id,
    origin_country: ['JP'],
    original_language: 'ja',
    genre_ids: [16],
  }));
  const tmdb = {
    getDiscoverTv: async () => ({ results: rows, total_pages: 1 }),
  };
  const ids = async (animeGenres) =>
    (await discover(tmdb, { animeGenres })).results.map((x) => x.id);
  const action = await ids('action'),
    comedy = await ids('comedy');
  assert.ok(action.includes(63926));
  assert.deepEqual(
    await ids('action~comedy'),
    action.filter((id) => comedy.includes(id))
  );
  assert.ok(!(await ids('all')).includes(99999999));
  assert.deepEqual(await ids('invalid'), []);
});

const { classify, matches, allowed } = require('./classification');
const groups = require('./groups.json');
test('all filter choices distinguish official genres from ranked tags', () => {
  assert.equal(allowed.size, 34);
  for (const [group, names] of Object.entries(groups)) {
    for (const name of names) {
      const key = name.toLowerCase().replaceAll(' ', '-');
      const source = name === 'Magical Girl' ? 'Mahou Shoujo' : name;
      assert.ok(allowed.has(key));
      const genre = classify({ genres: [source] });
      assert.equal(genre.has(key), group === 'Genres', key);
      const tag = (fields) =>
        classify({ tags: [{ name: source, ...fields }] }).has(key);
      assert.equal(tag({ rank: 70 }), group !== 'Genres', key);
      for (const fields of [
        {},
        { rank: 69 },
        { rank: 100, isAdult: true },
        { rank: 98, isGeneralSpoiler: true },
        { rank: 95, isMediaSpoiler: true },
      ]) {
        assert.equal(tag(fields), false, key);
      }
    }
  }
});
test('one exceptional season or a split vote does not qualify a whole series', () => {
  const high = classify({ tags: [{ name: 'Isekai', rank: 95 }] });
  const other = classify({ genres: ['Fantasy'] });
  assert.ok(!matches([high, other, other], ['isekai']));
  assert.ok(!matches([high, other], ['isekai']));
  assert.ok(matches([high, high, other], ['isekai']));
  assert.ok(!matches([high, other], ['isekai', 'fantasy']));
  assert.ok(!matches([], ['isekai']));
  assert.ok(matches([], []));
});
test('Isekai excludes low-ranked spoilers and absent tags even when the offline index nominates them', async (t) => {
  const mapping = require('./anime-map.json');
  const good = [65942, 65844, 94664, 64196];
  const bad = [45790, 46261, 127532, 67575, 37863, 97617];
  const results = [...bad, ...good].map((id) => ({
    id,
    origin_country: ['JP'],
    original_language: 'ja',
    genre_ids: [16],
  }));
  const request = t.mock.method(globalThis, 'fetch', async (_, options) => {
    const { ids } = JSON.parse(options.body).variables;
    const media = ids.map((id) => {
      const tags = [];
      if (good.includes(mapping[id])) tags.push({ name: 'Isekai', rank: 95 });
      if (id === 5712 || id === 6702)
        tags.push({ name: 'Isekai', rank: 30, isMediaSpoiler: true });
      return { id, status: 'FINISHED', genres: ['Fantasy'], tags };
    });
    return Response.json({ data: { Page: { media } } });
  });
  const tmdb = {
    discoverRegion: 'JP',
    getDiscoverTv: async () => ({ results, total_pages: 1 }),
  };
  for (let n = 0; n < 2; n++) {
    const data = await discover(tmdb, { animeGenres: 'isekai' });
    assert.deepEqual(
      data.results.map((x) => x.id),
      good
    );
  }
  assert.equal(request.mock.callCount(), 1);
});

test('anime search keeps returning TV shows, excludes movies and unrelated shows', async (t) => {
  const id = Object.values(require('./anime-map.json'))[0];
  const show = {
    id,
    media_type: 'tv',
    original_language: 'ja',
    origin_country: ['JP'],
    genre_ids: [16],
  };
  const rows = [
    show,
    { ...show, id: 99999999, media_type: 'movie' },
    { ...show, id: 99999998, original_language: 'en' },
  ];
  assert.deepEqual(
    await discover.searchIds({}, rows, { animeGenres: 'all' }),
    new Set([id])
  );
  t.mock.method(global, 'fetch', async () => ({
    ok: true,
    json: async () => ({
      data: { Page: { media: [], pageInfo: { hasNextPage: false } } },
    }),
  }));
  const tmdb = {
    getDiscoverTv: async () => ({ results: [show], total_pages: 1 }),
    getTvShowDetails: async () => ({
      seasons: [{ air_date: '2025-09-01', season_number: 1 }],
    }),
    getTvSeason: async () => ({
      episodes: ['2025-12-30', '2026-01-06'].map((air_date, i) => ({
        air_date,
        season_number: 1,
        episode_number: i + 1,
      })),
    }),
  };
  assert.deepEqual(
    await discover.searchIds(tmdb, rows, { animeSeason: '2026-winter' }),
    new Set([id])
  );
  assert.deepEqual(
    await discover.searchIds(tmdb, rows, { animeSeason: '2026-spring' }),
    new Set()
  );
});
