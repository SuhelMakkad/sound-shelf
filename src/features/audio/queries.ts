import {
	infiniteQueryOptions,
	type QueryClient,
	queryOptions,
} from "@tanstack/react-query";
import {
	type Audio,
	type AudioSearch,
	compactSearch,
	getAudio,
	getAudioSources,
	getRelatedAudio,
	getWaveform,
	MAX_PAGES,
	searchAudio,
} from "#/lib/openverse";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

// Openverse metadata changes rarely and anonymous clients get ~1000
// requests a day, so freshness windows are long. Broken media URLs are
// handled by a forced detail refresh in the player instead.
const SEARCH_STALE_TIME = 6 * HOUR;
const DETAIL_STALE_TIME = DAY;

/**
 * Hierarchical query keys. Invalidate `audioKeys.all` to drop everything, or a
 * narrower prefix such as `audioKeys.searches()` to drop only search pages.
 */
export const audioKeys = {
	all: ["audio"] as const,
	searches: () => [...audioKeys.all, "search"] as const,
	search: (search: AudioSearch) =>
		[...audioKeys.searches(), compactSearch(search)] as const,
	details: () => [...audioKeys.all, "detail"] as const,
	detail: (id: string) => [...audioKeys.details(), id] as const,
	related: (id: string) => [...audioKeys.all, "related", id] as const,
	waveform: (id: string) => [...audioKeys.all, "waveform", id] as const,
	sources: () => [...audioKeys.all, "sources"] as const,
};

/**
 * Writes list items into the detail cache so opening a track page from any
 * list renders instantly and costs no extra request.
 */
export function seedAudioDetails(client: QueryClient, items: Audio[]) {
	for (const audio of items) {
		const key = audioKeys.detail(audio.id);

		if (client.getQueryData(key) === undefined) {
			client.setQueryData(key, audio);
		}
	}
}

export const audioQueries = {
	search: (search: AudioSearch) =>
		infiniteQueryOptions({
			queryKey: audioKeys.search(search),
			queryFn: async ({ pageParam, signal, client }) => {
				const page = await searchAudio(search, pageParam, signal);
				seedAudioDetails(client, page.results);

				return page;
			},
			initialPageParam: 1,
			getNextPageParam: (lastPage) => {
				const lastAvailable = Math.min(lastPage.page_count, MAX_PAGES);
				if (lastPage.results.length === 0) return undefined;

				return lastPage.page < lastAvailable ? lastPage.page + 1 : undefined;
			},
			// Revalidating an infinite query refetches every loaded page in turn,
			// up to 12 requests. So only single-page searches go stale (one
			// request); once the user has paged further, the search is served
			// from cache until it is collected. Persisted searches keep page one.
			staleTime: (query) =>
				(query.state.data?.pages.length ?? 0) > 1
					? Number.POSITIVE_INFINITY
					: SEARCH_STALE_TIME,
			refetchOnReconnect: false,
		}),

	detail: (id: string) =>
		queryOptions({
			queryKey: audioKeys.detail(id),
			queryFn: ({ signal }) => getAudio(id, signal),
			staleTime: DETAIL_STALE_TIME,
		}),

	related: (id: string) =>
		queryOptions({
			queryKey: audioKeys.related(id),
			queryFn: async ({ signal, client }) => {
				const page = await getRelatedAudio(id, signal);
				seedAudioDetails(client, page.results);

				return page.results;
			},
			staleTime: 6 * HOUR,
		}),

	waveform: (id: string) =>
		queryOptions({
			queryKey: audioKeys.waveform(id),
			queryFn: ({ signal }) => getWaveform(id, signal),
			staleTime: Number.POSITIVE_INFINITY,
			gcTime: 15 * MINUTE,
		}),

	sources: () =>
		queryOptions({
			queryKey: audioKeys.sources(),
			queryFn: ({ signal }) => getAudioSources(signal),
			staleTime: DAY,
		}),
};
