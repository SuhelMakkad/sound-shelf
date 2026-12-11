import { describe, expect, it } from "vitest";
import { createSearchVisits } from "../use-search-tracking";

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
