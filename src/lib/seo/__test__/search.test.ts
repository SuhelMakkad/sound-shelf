import { describe, expect, it } from "vitest";
import { searchPath } from "#/lib/seo";

describe("searchPath", () => {
	it("is /search for an idle search", () => {
		expect(searchPath({})).toBe("/search");
	});

	it("orders keys and lower-cases the query", () => {
		expect(
			searchPath({
				license_type: "commercial",
				source: "freesound",
				q: "  Rain Window ",
			}),
		).toBe("/search?q=rain+window&source=freesound&license_type=commercial");
	});

	it("keeps filters without a query", () => {
		expect(searchPath({ source: "jamendo", category: "music" })).toBe(
			"/search?category=music&source=jamendo",
		);
	});
});
