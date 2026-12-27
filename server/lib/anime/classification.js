'use strict';
const groups = require('./groups.json');
const slug = (name) =>
  (name === 'Mahou Shoujo' ? 'Magical Girl' : name)
    .toLowerCase()
    .replaceAll(' ', '-');
const genres = new Set(groups.Genres.map(slug));
const ranked = new Set([...groups.Themes, ...groups.Demographics].map(slug));
const allowed = new Set([...genres, ...ranked]);
const MIN_RANK = 70;

// A community tag must never promote a title into an official genre.
function classify(media) {
  const labels = new Set();
  for (const name of media.genres || []) {
    const key = slug(name);
    if (genres.has(key)) labels.add(key);
  }
  for (const tag of media.tags || []) {
    if (
      tag.isAdult ||
      tag.isMediaSpoiler ||
      tag.isGeneralSpoiler ||
      !Number.isFinite(tag.rank) ||
      tag.rank < MIN_RANK
    )
      continue;
    const key = slug(tag.name);
    if (ranked.has(key)) labels.add(key);
  }
  return labels;
}

// Each vote must satisfy the complete combination on a single entry.
function matches(entries, selected) {
  if (!selected.length) return true;
  if (!entries?.length) return false;
  const votes = entries.filter((labels) =>
    selected.every((key) => labels.has(key))
  );
  return votes.length > entries.length / 2;
}

const fields = 'genres tags{name rank isMediaSpoiler isGeneralSpoiler isAdult}';
const query = `query Classify($ids:[Int]){
 Page(perPage:50){media(id_in:$ids,type:ANIME,countryOfOrigin:"JP",format_in:[TV,TV_SHORT,ONA],isAdult:false){
 id status startDate{year month} endDate{year month} ${fields}
 }}
}`;
const metadata = new Map();
async function fetchBatch(ids) {
  const r = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables: { ids } }),
  });
  if (!r.ok) throw Error('AniList classification unavailable: ' + r.status);
  const response = await r.json();
  if (response.errors || !response.data?.Page?.media)
    throw Error('Invalid AniList response');
  const result = new Map();
  for (const item of response.data.Page.media) {
    if (!['RELEASING', 'FINISHED', 'NOT_YET_RELEASED'].includes(item.status))
      continue;
    result.set(item.id, {
      status: item.status,
      start: item.startDate,
      end: item.endDate,
      labels: classify(item),
    });
  }
  return result;
}

// Share pending requests across simultaneous page loads. Do not cache API errors.
async function load(ids) {
  const now = Date.now();
  const requested = new Map();
  const missing = ids.filter((id) => {
    const entry = metadata.get(id);
    if (!entry || entry.until <= now) return true;
    requested.set(id, entry.promise);
    return false;
  });
  for (let i = 0; i < missing.length; i += 50) {
    const batch = missing.slice(i, i + 50);
    const promise = fetchBatch(batch).catch((error) => {
      for (const id of batch) metadata.delete(id);
      throw error;
    });
    for (const id of batch) {
      metadata.set(id, { until: now + 86400000, promise });
      requested.set(id, promise);
    }
    await promise;
  }
  return Promise.all(ids.map(async (id) => (await requested.get(id)).get(id)));
}

function monthOf(date) {
  return date?.month && date.year
    ? Date.UTC(date.year, date.month - 1, 1)
    : undefined;
}
async function verify(seriesIds, mappings, selected, quarter) {
  const grouped = seriesIds.map((id) => mappings.get(id) || []);
  const ids = [...new Set(grouped.flat())];
  const records = await load(ids);
  const data = new Map(ids.map((id, i) => [id, records[i]]));
  return new Set(
    seriesIds.filter((_, i) => {
      const records = grouped[i].map((id) => data.get(id)).filter(Boolean);
      const released = records.filter((x) => x.status !== 'NOT_YET_RELEASED');
      // For a carry-over, match only entries active in the requested quarter.
      const relevant = quarter
        ? released.filter((x) => {
            const start = monthOf(x.start),
              end = monthOf(x.end);
            return (
              start != null &&
              start < quarter.end &&
              (end != null ? end >= quarter.start : x.status === 'RELEASING')
            );
          })
        : released.length
          ? released
          : records;
      return matches(
        relevant.map((x) => x.labels),
        selected
      );
    })
  );
}
module.exports = { allowed, fields, classify, matches, verify };
