import { useEffect, useState } from "react";
import { describeFilters, trackEvent } from "#/lib/analytics";
import {
	type AudioSearch,
	compactSearch,
	countActiveFilters,
} from "#/lib/openverse";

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
 * Reports a search or a filter-only visit once its own results are on screen.
 * A count of zero is a result. An undefined count means loading or failed.
 */
export function useSearchTracking(
	search: AudioSearch,
	resultCount: number | undefined,
) {
	const [shouldReport] = useState(createSearchVisits);

	useEffect(() => {
		// Match the query cache's key, ignoring unrelated URL parameters.
		const query = compactSearch(search);
		const key = JSON.stringify(query);
		if (!shouldReport(key, resultCount !== undefined)) return;

		const params = {
			search_filters: describeFilters(query),
			filter_count: countActiveFilters(query),
			result_count: resultCount ?? 0,
		};

		if (query.q) trackEvent("search", { ...params, search_term: query.q });
		else if (params.filter_count) trackEvent("browse_category", params);
	}, [shouldReport, resultCount, search]);
}
