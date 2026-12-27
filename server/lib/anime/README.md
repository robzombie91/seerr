# Anime discovery for Seerr 3.5.2

In Series, open Active Filters and select Anime in Genres. Animation remains a separate TMDB genre. Removing Anime clears the seasonal and genre selectors. Links use animeSeason=2027-winter and animeGenres=action~fantasy. All selected genres must match. Use animeGenres=all to browse without a season.

The date windows are January–March, April–June, July–September and October–December. A known premiere month takes priority over the AniList season label. A returning series can match through a season listing or a continuing regular broadcast across the boundary with a gap of at most 35 days. Dates and cross-catalog matches can be incomplete. Seasonal discovery queries AniList and TMDB. All-year scrolling loads matching TMDB pages incrementally, so the reported total is a lower bound until the last page.

Run the offline tests with node --test server/lib/anime/discover.test.cjs. Use the repository's pnpm build command and Dockerfile. Deploy with the existing Seerr config volume. No database migration or additional API key is required.

## Catalog attribution

The derived lookup databases in this directory are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The accompanying application code remains under Seerr's license.

- [Fribb/anime-lists](https://github.com/Fribb/anime-lists) provides the AniList to TMDB TV identifiers. anime-map.json is the TV and ONA subset and catalog-tv.json includes all TV mappings.
- [manami-project/anime-offline-database](https://github.com/manami-project/anime-offline-database) provides the TV and ONA tags in genre-index.json, limited to the labels in groups.json and normalized to URL slugs.
- These are December 2026 snapshots. They do not update automatically. Seasonal entries also use live AniList genres, tags and titles.
