import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { trackEvent } from "#/lib/analytics";
import type { AudioSearch } from "#/lib/openverse";
import { createSearchVisits, useSearchTracking } from "../use-search-tracking";

vi.mock("#/lib/analytics", async (importOriginal) => ({
	...(await importOriginal<typeof import("#/lib/analytics")>()),
	trackEvent: vi.fn(),
}));

describe("createSearchVisits", () => {
	it("counts a search once, when its results show", () => {
		const shouldReport = createSearchVisits();

		expect(shouldReport("rain", false)).toBe(false);
		expect(shouldReport("rain", true)).toBe(true);
		expect(shouldReport("rain", true)).toBe(false);
	});

	it("counts a search again after visiting one that never showed results", () => {
		const shouldReport = createSearchVisits();

		expect(shouldReport("rain", true)).toBe(true);
		// Back from a search that failed or was still loading.
		expect(shouldReport("thunder", false)).toBe(false);
		expect(shouldReport("rain", true)).toBe(true);
	});
});

it("separates filter-only browsing from searches and waits for each visit's results", async () => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	const root = createRoot(document.createElement("div"));

	function Results(props: { search: AudioSearch; count?: number }) {
		useSearchTracking(props.search, props.count);
		return null;
	}

	function show(search: AudioSearch, count?: number) {
		return act(async () => {
			root.render(
				createElement(
					StrictMode,
					null,
					createElement(Results, { search, count }),
				),
			);
		});
	}

	try {
		const music = { category: "music", source: "jamendo" } as const;
		await show(music, 8);
		await show(music, 12);
		await show({ category: "pronunciation" });
		expect(trackEvent).toHaveBeenCalledTimes(1);
		await show({ category: "pronunciation" }, 0);
		await show({ q: " rain ", source: "freesound" }, 0);
		await show({ q: " " }, 0);

		expect(vi.mocked(trackEvent).mock.calls).toEqual([
			[
				"browse_category",
				{
					search_filters: "category:music;source:jamendo",
					filter_count: 2,
					result_count: 8,
				},
			],
			[
				"browse_category",
				{
					search_filters: "category:pronunciation",
					filter_count: 1,
					result_count: 0,
				},
			],
			[
				"search",
				{
					search_term: "rain",
					search_filters: "source:freesound",
					filter_count: 1,
					result_count: 0,
				},
			],
		]);
	} finally {
		await act(async () => root.unmount());
		vi.unstubAllGlobals();
	}
});
