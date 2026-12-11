import {
	AUDIO_SEARCH_FILTER_KEYS,
	type AudioSearch,
	compactSearch,
} from "#/lib/openverse";

const KEY_ORDER = ["q", ...AUDIO_SEARCH_FILTER_KEYS] as const;

/**
 * One address per search, for its `og:url`: known keys only, in a fixed
 * order, with the query trimmed and lower-cased (Openverse ignores case).
 */
export function searchPath(search: AudioSearch) {
	const compact = compactSearch(search);
	const params = new URLSearchParams();

	for (const key of KEY_ORDER) {
		const value = compact[key];
		if (value) params.set(key, key === "q" ? value.toLowerCase() : value);
	}

	const query = params.toString();

	return query ? `/search?${query}` : "/search";
}
