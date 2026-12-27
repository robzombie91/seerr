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
test('genre combinations match all selected tags and exclude unrelated TV', async () => {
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
