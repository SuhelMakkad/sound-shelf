import { useEffect, useState } from "react";
import { describeFilters, trackEvent } from "#/lib/analytics";
import { type AudioSearch, countActiveFilters } from "#/lib/openverse";

/**
 * Decides when a search counts: once per visit to it, as soon as its
 * results are shown. A visit ends when the page moves to another search,
 * so coming back to one (with Back, say) counts again, as a results page
 * view would, even if the search in between never showed results.
 */
export function createSearchVisits() {
	let visit: { key: string; reported: boolean } | null = null;

	return function shouldReport(key: string, hasResults: boolean) {
		if (visit?.key !== key) visit = { key, reported: false };
		if (!hasResults || visit.reported) return false;

		visit.reported = true;

		return true;
	};
}

/**
 * Reports a search once its results are on screen, with how many tracks
 * Openverse matched (0 for none). `resultCount` is undefined while the
 * search's own results are loading or failed to load.
 */
export function useSearchTracking(
	search: AudioSearch,
	resultCount: number | undefined,
) {
	const key = JSON.stringify(search);
	const [shouldReport] = useState(createSearchVisits);

	useEffect(() => {
		if (!shouldReport(key, resultCount !== undefined)) return;

		trackEvent("search", {
			search_term: search.q ?? "",
			search_filters: describeFilters(search),
			filter_count: countActiveFilters(search),
			result_count: resultCount ?? 0,
		});
	}, [shouldReport, key, resultCount, search]);
}
