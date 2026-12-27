# Anime discovery for Seerr 3.5.2

In Series, open Active Filters and select Anime in Genres. Animation remains a separate TMDB genre. Removing Anime clears the seasonal and genre selectors. Links use animeSeason=2027-winter and animeGenres=action~fantasy. All selected genres must match. Use animeGenres=all to browse without a season.

The date windows are January–March, April–June, July–September and October–December. A known premiere month takes priority over the AniList season label. A returning series can match through a season listing or a continuing regular broadcast across the boundary with a gap of at most 35 days. Dates and cross-catalog matches can be incomplete. Seasonal discovery queries AniList and TMDB. All-year scrolling loads matching TMDB pages incrementally, so the reported total is a lower bound until the last page.

Run the offline tests with node --test server/lib/anime/discover.test.cjs. Use the repository's pnpm build command and Dockerfile. Deploy with the existing Seerr config volume. No database migration or additional API key is required.

## Catalog attribution

The derived lookup databases in this directory are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The accompanying application code remains under Seerr's license.

- [Fribb/anime-lists](https://github.com/Fribb/anime-lists) provides the AniList to TMDB TV identifiers. anime-map.json is the TV and ONA subset and catalog-tv.json includes all TV mappings.
- [manami-project/anime-offline-database](https://github.com/manami-project/anime-offline-database) provides the TV and ONA tags in genre-index.json, limited to the labels in groups.json and normalized to URL slugs.
- These are December 2026 snapshots. They do not update automatically. Seasonal entries also use live AniList genres, tags and titles.

## Genre relevance

The offline tags only shortlist candidates. For filtered searches, the server verifies public anime IDs against AniList, in batches of up to 50, and caches the classifications in memory for 24 hours. The lookup sends IDs, never a Seerr API key or account data. If verification fails, the search can fail instead of showing unverified matches.

Official genres come from the AniList genre field. Themes and demographics require a relevance rank of at least 70 out of 100 and exclude adult and spoiler tags. All selected labels must occur together on a strict majority of the mapped Japanese TV, TV short or ONA entries. All-year browsing favors released entries if available. Season searches vote only on entries in the selected quarter, with date overlap required for carry-overs. Sparse or inaccurate metadata can omit valid titles.
