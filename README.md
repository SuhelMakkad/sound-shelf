# Sound Shelf

Browse and listen to millions of openly licensed songs, sound effects and recordings from [Openverse](https://openverse.org). The app is built with TanStack Start in SPA mode, TanStack Router, TanStack Query and TanStack Store. AI agents can search the same catalogue through a built-in [MCP server](#ai-agents-mcp) at `/mcp`.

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
| `bun run deploy` | Build, then deploy the Worker and static assets to Cloudflare |
| `bun run smoke:mcp [url] [query]` | Call a running MCP endpoint with the official MCP client (defaults to `http://localhost:3000/mcp`) |

## Features

- **Discover**: a search-first home with quick picks, a daily featured shelf, "Jump back in" from your history and curated topics.
- **Search**: URL-driven searches and filters (source, type, duration, usage rights), shareable and Back-button friendly, with explicit "Load 20 more" paging.
- **Track pages**: an interactive waveform (click or use the arrow keys to seek), license details with one-click attribution, tags and related tracks.
- **Persistent player**: a queue taken from the list you pressed play in, repeat off/all/one, keyboard shortcuts, Media Session (lock screen and hardware keys) and a compact mobile player with a Now Playing sheet.
- **Library**: liked tracks and recently played, stored on this device.
- **Use with AI**: an MCP server lets Claude, ChatGPT, Codex, Cursor, VS Code and other agents find audio by need, with license filters and ready-made attribution. The `/ai` page shows how to connect each client.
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
    analytics/            Google Analytics: gtag setup and the typed event catalogue
    seo/                  Head tags, structured data and indexing policy for search and answer engines
  features/               Vertical slices; lower layers never import higher ones
    player/               Audio engine (one HTMLAudioElement), stores, hooks, player UI
    library/              Liked and history store (localStorage), like button
    theme/                Theme store and the no-flash init script
    audio/                Query keys and factories, cache policy, track UI (rows, cards, waveform, license)
    search/               Search box and filters
    discover/             Home content and shelves
    mcp/                  MCP server for AI agents: tools, search, Openverse transport and cache, the /ai page's content
  components/             Shared UI: shadcn primitives (ui/), layout, feedback states, media
  app/                    Composition: QueryClient creation, providers, bootstrap effects, analytics wiring, route skeletons, devtools
  routes/                 Thin route files: search validation, loaders, page composition; server routes /mcp and /llms.txt
```

Dependencies flow one way: `lib` → `player`/`library`/`theme` → `audio` → `search`/`discover` → `components/layout` → `routes`. `features/mcp` depends only on `lib` (and the UI kit for the `/ai` page); its server code never reaches the browser bundle.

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

The shell is prerendered at `/` but served for every URL and every visitor, so it carries each page's skeleton and nothing that depends on the date or on storage. A tiny inline script (`app/shell-markers.ts`) tags `<html>` with the requested page, and with whether this device has listening history, before first paint; CSS then shows only the matching skeleton, including Discover's "Jump back in" shelf for returning listeners. A deep link therefore paints the right placeholder before JavaScript loads. One shared pending component (`app/route-skeleton.tsx`) renders the same markup until hydration, which keeps React's hydration clean, and the route's own skeleton after. The build fails if `index.html` lacks any page's skeleton (`app/shell-check.ts`), since that means it holds a rendered page that every other URL would fail to hydrate.

The app deploys as one Cloudflare Worker with static assets. `@cloudflare/vite-plugin` builds the client into `dist/client` and TanStack Start's server entry into `dist/server`, and runs that server in workerd during `bun run dev`. The build's prerender of the shell also runs in workerd, which cannot see the Node flag TanStack Start uses to recognise it, so `vite.config.ts` sets `TSS_SHELL` for the Worker: the SPA shell is all it ever renders. `wrangler.jsonc` sets `run_worker_first: ["/mcp", "/llms.txt"]`, so only those two paths run code; every other request is a static asset, and `not_found_handling: "single-page-application"` gives deep links such as `/search?q=rain` or `/audio/<id>` the shell. The site itself still works on any static host with an SPA fallback to `index.html`; only the MCP endpoint needs the Worker.

Production is https://soundshelf.hostleaf.cloud, a Workers Custom Domain set in `wrangler.jsonc`; `wrangler deploy` creates its DNS record and certificate. The zone also routes `*.hostleaf.cloud/*` to another Worker, and routes run before Custom Domains, so `wrangler.jsonc` adds a more specific `soundshelf.hostleaf.cloud/*` route that sends this hostname to sound-shelf. `workers_dev` and `preview_urls` are off, so the Worker answers on no other host.

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull request and every push to `main`. Its `check` job runs `biome ci`, the typecheck, the tests and the build. On `main`, once that passes, the `deploy` job builds again, runs `wrangler deploy` in the GitHub `production` environment, then runs a small live smoke test: `/` and a deep link return HTML, `/llms.txt` answers, and `/mcp` lists its tools. These probes check production routing and Worker availability; unit tests cover the crawler files and indexing policy. Run them locally with `PRODUCTION_URL=https://soundshelf.hostleaf.cloud bash scripts/smoke-production.sh`. CI retries a failed pass up to 12 times at 10-second intervals while the deployment propagates. The smoke test never calls Openverse. Pull requests are checked but not deployed. To redeploy `main` without a new commit, use **Run workflow** on the CI workflow in the Actions tab.

The deploy reads two secrets from the `production` environment, which only `main` may use:

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | The Cloudflare account that owns the Worker |
| `CLOUDFLARE_API_TOKEN` | An account API token from the **Edit Cloudflare Workers** template, scoped to that account and the `hostleaf.cloud` zone |

```bash
gh secret set CLOUDFLARE_API_TOKEN --env production
```

To deploy from your machine instead:

```bash
bunx wrangler login
bun run deploy
```

Optional settings, none needed to run:

| Name | Kind | Purpose |
| --- | --- | --- |
| `OPENVERSE_CLIENT_ID`, `OPENVERSE_CLIENT_SECRET` | Secrets (`bunx wrangler secret put <NAME>`) | An [Openverse API client](https://api.openverse.org/v1/#tag/auth/operation/register) for higher rate limits than anonymous access. If the token request fails, the Worker falls back to anonymous requests. |
| `MCP_ALLOWED_ORIGINS` | Variable | Extra browser origins allowed to call `/mcp`, comma-separated, or `*`. Same-origin, localhost and non-browser clients are always allowed. |

## Analytics

The site reports the listening journey to Google Analytics 4 with gtag.js. The measurement ID is read at build time from `VITE_GA_MEASUREMENT_ID`, which `.env.production` sets, so `bun run build`, CI and `bun run deploy` all include it. `bun run dev` loads no tracker and logs each event to the browser console (at the Verbose level) instead. To send development events to GA's DebugView, start the dev server with the ID set:

```bash
VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX bun run dev
```

Development builds then add `debug_mode` to every event the app sends, so they show in **Admin → DebugView** and the property's developer-traffic filter keeps them out of reports. gtag's own automatic events (scrolls, engagement, session starts) carry no such flag, so keep these sessions short: they count as ordinary `localhost` traffic.

There are no ads, so the consent defaults deny every advertising signal (`ad_storage`, `ad_user_data`, `ad_personalization`), and Google signals and ad personalisation are off; only analytics storage is used.

The app sends its own page views: one per new path or query, as the router commits the page and before the page reports anything itself, and never for a `#fragment` jump or a reload of the same address. Each page view also sets the page (title, address, referrer) for every later event, gtag's own included. When a retry succeeds at the same URL, the title updates for later events without changing the referrer or adding another page view. The property's enhanced measurement therefore has **Page changes based on browser history events** and **Site search** turned off. Other enhanced measurement (scrolls, outbound clicks, file downloads) stays on. Email addresses are replaced with `[email]` in every parameter, addresses and titles included, since a search box invites them and Google's terms forbid personal information.

Listening is measured as the share of the track heard. The player engine reads the audio element's `played` ranges, the parts of the track the browser reached by playing it, so seeking ahead never counts, a section played again counts once, and the order or timing of media events cannot change the result. It reports them on `timeupdate`, which keeps firing in background tabs, and when a listen ends. A listen is each start the engine reports: every track it plays, and an ended track played again (`replay`, which reloads the track so its ranges start afresh). Repeat-one keeps one listen while it loops: the loops play the same audio, so milestones and completion are reported once and a short sound left looping is not reported as hundreds of plays. When an expired file URL is refreshed mid-listen, what the old file played still counts.

| Event | When | Parameters |
| --- | --- | --- |
| `page_view` | Each new page | `page_title`, `page_location`, `page_referrer` (the previous page), `page_type` (`discover`, `search`, `track`, `library`, `ai`, `not_found`, `error`) |
| `search` | Results appear for a nonempty search term, including zero matches | `search_term`, `search_filters` (e.g. `length:short;source:freesound`), `filter_count`, `result_count` |
| `browse_category` | Results appear for filters alone, such as Music or Pronunciations | `search_filters`, `filter_count`, `result_count` |
| `select_content` | A track is opened from a list, or an AI client tab is picked | `content_type` (`track` or `ai_client`), `content_id`, `list_name` |
| `audio_start` | A listen begins | track parameters, `list_name`, `start_reason` (`select`, `next`, `previous`, `jump`, `auto`, `retry`, `replay`), `queue_position`, `queue_length` |
| `audio_progress` | 25, 50 and 75% of the track heard | track parameters, `percent` |
| `audio_complete` | 95% of the track heard | track parameters |
| `audio_error` | Playback fails | track parameters, `error_message` |
| `like_track`, `unlike_track` | The heart is pressed | track parameters |
| `copy_attribution` | Attribution is copied | track parameters |
| `download_click` | "Download at …" is clicked | track parameters, `link_domain` |
| `copy_ai_snippet` | A setup snippet, the endpoint or an example prompt is copied on `/ai` | `snippet` (e.g. `setup:cursor`, `endpoint`, `prompt:2`) |
| `rate_limited` | Once per continuous Openverse cooldown, including one already active at startup | `cooldown_seconds` remaining when reported |
| `exception` | Once per route error, including each failed retry | `description`, `fatal` |

Track parameters are `track_id`, `track_title`, `track_source`, `track_license` and `track_duration_sec`. `list_name` is the kind of list, such as `Search`, `Related`, `Featured`, `Liked tracks`, `Recently played` or `Player`.

The property registers the parameters worth grouping reports by as event-scoped custom dimensions: `page_type`, `list_name`, `start_reason`, `percent`, `track_title`, `track_source`, `track_license`, `search_filters`, `snippet` and `error_message`. `search_term`, `content_type`, `content_id` and `link_domain` are built-in dimensions. The rest, such as `track_id`, queue positions and counts, are collected with each event but left unregistered: unique per track or free-form values would crowd reports into "(other)". `audio_start`, `audio_complete`, `like_track`, `copy_attribution`, `download_click` and `copy_ai_snippet` are key events. Add new events to `lib/analytics/events.ts`, and register a new parameter in the property if reports should group by it.

## Search and AI discovery

Every URL is answered with the same prerendered shell, and pages render in the browser, so the site is described to crawlers in two layers:

- **The shell, for crawlers that do not run JavaScript** (link previews in Slack, X or iMessage, most AI crawlers): the site's title and description, an Open Graph and X card with `public/og-image.jpg`, `WebSite` structured data, icons and a web manifest, the footer's plain description of the site, and a `<noscript>` note. It never names one page: no canonical link, `og:url` or `noindex`, since the file is served at every address. The build fails if it does (`app/shell-check.ts`), or if it links to a file the build lacks.
- **Each page's `head()`, in the browser** (`lib/seo/head.ts`), which Googlebot and Bingbot render: a title, description, canonical link, `og:url`, robots policy and social card per page. Track pages (`features/audio/seo.ts`) describe the track and, in a second sentence, what its license allows and every restriction it carries. If clipping to the 160 characters a search result shows would cut that sentence, it goes first; if it would still be cut, the description says only to check the license. The head follows the track's query, so a refreshed record (a background refetch, a renewed media URL) updates the license, robots policy and media tags too. They show the track's artwork in a summary card, and add JSON-LD: a `MusicRecording` encoded by an `AudioObject` for music, an `AudioObject` for effects, speech and pronunciations, with length, file, license and credit line. Missing catalogue fields are left out rather than guessed.

The shell's description and card would otherwise stay in the page beside the page's own tags, since React does not remove head tags it did not render, so they carry `data-shell-seo` and the inline shell script removes them before hydration. Page tags render only in the browser for the same reason: the shell is prerendered at `/`, and the home page's canonical link must not reach every other URL.

A page that fails (a missing track, an unknown address, a load error) is marked `noindex` by `NotFound` and `RouteError`, which React hoists into the head; route heads leave a failed load's robots policy to them. A render error after a track has loaded leaves the track's canonical link and robots tag beside that `noindex`: search engines apply the most restrictive robots rule, and TanStack Router gives `head()` no sign of a component's error.

| Page | Indexing | Canonical |
| --- | --- | --- |
| `/`, `/ai` | Eligible for indexing; listed in `sitemap.xml` | Itself |
| `/audio/<id>` | Eligible for indexing, found through links | Itself |
| `/audio/<id>` flagged sensitive by Openverse | `noindex, follow` | None |
| `/search` (any query or filters), `/library` | `noindex, follow`, by `X-Robots-Tag` (`public/_headers`) and robots meta | None |
| Missing tracks, unknown pages, load errors | `noindex` (also keeps an Openverse rate-limit error out of results) | None |

`public/robots.txt` allows every crawler and points at the sitemap. `/llms.txt` describes the site, its search parameters, its licensing and the MCP server for agents that read it.

Cloudflare settings on the `hostleaf.cloud` zone also decide who can crawl, and they win over these files. In December 2026 the zone served Cloudflare's **managed robots.txt**, which prepends `Disallow: /` groups for AI training crawlers (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot and others) and `Content-Signal: search=yes,ai-train=no,use=reference`, and requests sent with the user agents `GPTBot`, `ClaudeBot`, `PerplexityBot`, `Amazonbot`, `CCBot` and some others got `403`, while `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot` and `Perplexity-User` got `200`. Those were probes with each user agent, not the crawlers themselves: Cloudflare's verified-bot rules may treat the real crawlers differently, so check its **AI Crawl Control** page for what they actually got. To let Perplexity's index, or AI training crawlers, read the site, change **AI Crawl Control** (and **Security → Bots**) in the Cloudflare dashboard; the repository's robots.txt cannot override a named group or a block at the edge.

After a deploy, submit `https://soundshelf.hostleaf.cloud/sitemap.xml` in Google Search Console and Bing Webmaster Tools, and use their URL inspection to check a track page's rendered HTML and chosen canonical.

## AI agents (MCP)

`/mcp` is a [Model Context Protocol](https://modelcontextprotocol.io) server built with [`@tanstack/ai-mcp`](https://tanstack.com/ai/latest/docs/mcp/server). It speaks Streamable HTTP, statelessly, for MCP 2025 and 2026 clients, and needs no sign-in. Opening `/mcp` in a browser redirects to `/ai`, which has setup steps for each client; `/llms.txt` describes the server for agents that read it. For example, in Claude Code:

```bash
claude mcp add --transport http sound-shelf https://soundshelf.hostleaf.cloud/mcp
```

It offers three read-only tools:

| Tool | What it does |
| --- | --- |
| `search_audio` | Finds audio by 1–4 keywords, with filters for source (Freesound effects, Jamendo music, Wikimedia recordings), usage rights (commercial use, modification, no attribution), length, file type and direct download. Results are short rows with a listen link, length, license summary and the file to use. |
| `get_audio` | One track in full: ready-to-paste attribution, every file and whether it needs a login, tags and source pages. |
| `get_related_audio` | Tracks similar to one the user liked, with the same filters. |

The design follows how agents actually search, checked against the live API:

- **Keywords, not sentences.** Openverse requires every word to match, so a sentence such as "calm piano music for a meditation app" returns nothing. The tool asks for 1–4 keywords plus an optional `fallback_query`; if the main query finds nothing the fallback runs once, and the answer says so. No-match answers suggest shorter queries.
- **Requirements are filters, checked twice.** Usage rights, length, file type and direct-download needs map onto Openverse parameters where it has them, and every result is checked again locally against an explicit license matrix (Sampling+ licenses, for instance, allow neither commercial use nor modification), so an agent never offers a track the user may not use.
- **Honest files.** Freesound streams an MP3 preview; its WAV or FLAC originals need a Freesound login. Results say which file is a preview, which needs a login, and which downloads directly.
- **A small, fixed cost per call.** One search makes at most two Openverse requests and returns a cursor for more, which resumes exactly where it stopped. Responses are cached at the edge (`caches.default`) and in the isolate's memory, details found in a search are reused by `get_audio`, and a 429 from Openverse pauses requests instead of retrying.
- **Read-only and bounded.** Tools are annotated read-only, provider strings are clipped, and browser calls from unlisted origins are refused.

Check a deployment end to end with `bun run smoke:mcp https://soundshelf.hostleaf.cloud/mcp`.

## Licensing of audio

Each track keeps its own Creative Commons or public-domain license. Track pages explain what the license allows and offer ready-made attribution text. Check the license before you reuse a track.
