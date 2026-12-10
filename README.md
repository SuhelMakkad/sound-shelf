# Sound Shelf

Browse and listen to millions of openly licensed songs, sound effects and recordings from [Openverse](https://openverse.org). The app is built with TanStack Start in SPA mode, TanStack Router, TanStack Query and TanStack Store.

## Getting started

```bash
bun install
bun run dev
```

The app runs at http://localhost:3000.

| Script | What it does |
| --- | --- |
| `bun run dev` | Dev server with HMR and TanStack devtools |
| `bun run build` | Production build; the SPA shell is written to `dist/client/index.html` |
| `bun run test` | Unit tests (Vitest) |
| `bun run typecheck` | TypeScript without emitting |
| `bun run check` | Biome format and lint |
| `bun run deploy` | Build and deploy `dist/client` as static assets to Cloudflare |

## Features

- **Discover**: a search-first home with quick picks, a daily featured shelf, "Jump back in" from your history and curated topics.
- **Search**: URL-driven searches and filters (source, type, duration, usage rights), shareable and Back-button friendly, with explicit "Load 20 more" paging.
- **Track pages**: an interactive waveform (click or use the arrow keys to seek), license details with one-click attribution, tags and related tracks.
- **Persistent player**: a queue taken from the list you pressed play in, repeat off/all/one, keyboard shortcuts, Media Session (lock screen and hardware keys) and a compact mobile player with a Now Playing sheet.
- **Library**: liked tracks and recently played, stored on this device.
- **Loading states**: every page has a skeleton shaped like its content, so pages fill in without moving around.
- Light and dark themes, plus accessible controls throughout.

Keyboard shortcuts: <kbd>Space</kbd>/<kbd>K</kbd> play or pause, <kbd>←</kbd>/<kbd>→</kbd> seek 5 s, <kbd>Shift</kbd>+<kbd>←</kbd>/<kbd>→</kbd> previous or next, <kbd>M</kbd> mute, <kbd>/</kbd> focus search.

## Architecture

```
src/
  lib/                    Framework-free building blocks
    openverse/            API client, types, search-param model, formatting, rate-limit cooldown
    query-persistence.ts  Bounded localStorage persistence for the Query cache
    store.ts              Small TanStack Store helpers
  features/               Vertical slices; lower layers never import higher ones
    player/               Audio engine (one HTMLAudioElement), stores, hooks, player UI
    library/              Liked and history store (localStorage), like button
    theme/                Theme store and the no-flash init script
    audio/                Query keys and factories, cache policy, track UI (rows, cards, waveform, license)
    search/               Search box and filters
    discover/             Home content and shelves
  components/             Shared UI: shadcn primitives (ui/), layout, feedback states, media
  app/                    Composition: QueryClient creation, providers, bootstrap effects, route skeletons, devtools
  routes/                 Thin route files: search validation, loaders, page composition
```

Dependencies flow one way: `lib` → `player`/`library`/`theme` → `audio` → `search`/`discover` → `components/layout` → `routes`.

File names are kebab-case throughout, including the generated route tree (`src/route-tree.gen.ts`). Tests live in a `__test__` folder beside the code they cover, for example `lib/openverse/__test__/client.test.ts`; Vitest only collects tests from those folders. Shared test fixtures are in `src/test/`.

### Data and caching

Openverse allows anonymous clients about **100 requests a minute and 1,000 a day** per IP, with at most 20 results per page and 240 per search. The app is designed around that budget:

- **Query factories** in `features/audio/queries.ts` are the single source of keys and options for loaders and components: `['audio', 'search', params]` (infinite), `detail`, `related`, `waveform` and `sources`.
- **Long freshness windows** (details 24 h, waveforms forever) and no refetch on window focus. A search on its first page goes stale after 6 h and revalidates with one request; once you have paged further it is served from cache, because revalidating an infinite query refetches every loaded page. Retries happen only for network errors and 5xx responses.
- **Seeding**: search and related results are written into the detail cache, so opening a track from a list costs no request.
- **Persistence**: the last 10 searches (first page only), the 100 most recent tracks and source stats are saved to localStorage for 24 h. The cache is restored synchronously before the router starts, so route loaders can use it.
- **Rate limiting**: after a 429, new requests pause for a cooldown. A banner shows a countdown, and anything already loaded keeps working.
- **No hover preloading**, and searches run on submit rather than on every keystroke.

### SPA mode and deployment

`tanstackStart({ spa: { enabled: true } })` prerenders only the root shell at build time, writing it to `dist/client/index.html`. Route content renders in the browser. Browser-only state (library, volume, theme) hydrates after mount, and location-dependent header UI renders client-only so the shell never mismatches.

The shell is prerendered at `/` but served for every URL and every visitor, so it carries each page's skeleton and nothing that depends on the date or on storage. A tiny inline script (`app/shell-markers.ts`) tags `<html>` with the requested page, and with whether this device has listening history, before first paint; CSS then shows only the matching skeleton, including Discover's "Jump back in" shelf for returning listeners. A deep link therefore paints the right placeholder before JavaScript loads. One shared pending component (`app/route-skeleton.tsx`) renders the same markup until hydration, which keeps React's hydration clean, and the route's own skeleton after.

Deployment is static: `wrangler.jsonc` serves `dist/client` with `not_found_handling: "single-page-application"`, so deep links such as `/search?q=rain` or `/audio/<id>` get the shell. Any static host with an SPA fallback to `index.html` works.

## Licensing of audio

Each track keeps its own Creative Commons or public-domain license. Track pages explain what the license allows and offer ready-made attribution text. Check the license before you reuse a track.
