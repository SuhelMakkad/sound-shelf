import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type {
	DehydratedQuery,
	QueryPersistenceOptions,
} from "#/lib/query-persistence";
import { audioKeys, DAY } from "./queries";

const MAX_PERSISTED_SEARCHES = 10;
const MAX_PERSISTED_DETAILS = 100;

/**
 * Persisted queries must outlive the snapshot's max age in memory too,
 * otherwise garbage collection silently drops them from the next snapshot.
 */
export function registerAudioQueryDefaults(client: QueryClient) {
	client.setQueryDefaults(audioKeys.searches(), { gcTime: DAY });
	client.setQueryDefaults(audioKeys.details(), { gcTime: DAY });
	client.setQueryDefaults(audioKeys.sources(), { gcTime: DAY });
}

function hasPrefix(query: DehydratedQuery, prefix: readonly unknown[]) {
	return prefix.every((part, index) => query.queryKey[index] === part);
}

function newestFirst(a: DehydratedQuery, b: DehydratedQuery) {
	return b.state.dataUpdatedAt - a.state.dataUpdatedAt;
}

/** Keeps only the first page of a search so restored searches stay small. */
function firstPageOnly(query: DehydratedQuery): DehydratedQuery {
	const data = query.state.data as InfiniteData<unknown, unknown> | undefined;
	if (!data?.pages || data.pages.length <= 1) return query;

	return {
		...query,
		state: {
			...query.state,
			data: {
				pages: data.pages.slice(0, 1),
				pageParams: data.pageParams.slice(0, 1),
			},
		},
	};
}

/**
 * Persist recent searches (first page), recently seen tracks and source
 * stats. Related lists and waveforms are cheap to refetch and stay in memory.
 */
function selectPersistedQueries(queries: DehydratedQuery[]) {
	const searches = queries
		.filter((query) => hasPrefix(query, audioKeys.searches()))
		.sort(newestFirst)
		.slice(0, MAX_PERSISTED_SEARCHES)
		.map(firstPageOnly);

	const details = queries
		.filter((query) => hasPrefix(query, audioKeys.details()))
		.sort(newestFirst)
		.slice(0, MAX_PERSISTED_DETAILS);

	const sources = queries.filter((query) =>
		hasPrefix(query, audioKeys.sources()),
	);

	return [...searches, ...details, ...sources];
}

export const audioCachePersistence: QueryPersistenceOptions = {
	storageKey: "sound-shelf:query-cache",
	buster: "audio-v1",
	maxAge: DAY,
	select: selectPersistedQueries,
};
