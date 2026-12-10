import { describe, expect, it } from "vitest";
import {
	compactSearch,
	countActiveFilters,
	MAX_QUERY_LENGTH,
	parseAudioSearch,
	parseLicenseTypes,
	reachedResultCap,
	serializeLicenseTypes,
	toApiParams,
} from "../search-params";

describe("parseAudioSearch", () => {
	it("keeps known values and drops unknown ones", () => {
		expect(
			parseAudioSearch({
				q: "  rain  ",
				source: "freesound",
				category: "sound_effect",
				length: "forever",
				extra: "x",
			}),
		).toEqual({ q: "rain", source: "freesound" });
	});

	it("accepts numeric and boolean queries the router JSON-parsed", () => {
		expect(parseAudioSearch({ q: 1999 })).toEqual({ q: "1999" });
		expect(parseAudioSearch({ q: true })).toEqual({ q: "true" });
	});

	it("caps the query length", () => {
		const q = "a".repeat(MAX_QUERY_LENGTH + 50);

		expect(parseAudioSearch({ q }).q).toHaveLength(MAX_QUERY_LENGTH);
	});

	it("normalises license types into a canonical comma list", () => {
		expect(
			parseAudioSearch({ license_type: "modification,commercial,bogus" }),
		).toEqual({
			license_type: "commercial,modification",
		});
		expect(parseAudioSearch({ license_type: "" })).toEqual({});
	});
});

describe("license types", () => {
	it("parses strings and arrays in option order", () => {
		expect(parseLicenseTypes("modification,commercial")).toEqual([
			"commercial",
			"modification",
		]);
		expect(parseLicenseTypes(["modification"])).toEqual(["modification"]);
		expect(parseLicenseTypes(42)).toEqual([]);
	});

	it("serialises an empty selection to undefined", () => {
		expect(serializeLicenseTypes([])).toBeUndefined();
		expect(serializeLicenseTypes(["modification", "commercial"])).toBe(
			"commercial,modification",
		);
	});
});

describe("compactSearch", () => {
	it("produces equal objects for equal searches", () => {
		expect(compactSearch({ q: " piano ", source: undefined })).toEqual({
			q: "piano",
		});
		expect(compactSearch({ q: "   " })).toEqual({});
	});
});

describe("countActiveFilters", () => {
	it("ignores the query", () => {
		expect(
			countActiveFilters({ q: "x", source: "jamendo", length: "short" }),
		).toBe(2);
	});
});

describe("toApiParams", () => {
	it("adds paging within anonymous limits", () => {
		expect(toApiParams({ q: "rain" }, 3)).toEqual({
			q: "rain",
			page: 3,
			page_size: 20,
		});
	});
});

describe("reachedResultCap", () => {
	const rows = (count: number) => ({ results: Array.from({ length: count }) });

	it("is true once 240 rows were fetched, even if some were duplicates", () => {
		expect(reachedResultCap(Array.from({ length: 12 }, () => rows(20)))).toBe(
			true,
		);
	});

	it("is false when the search simply ran out", () => {
		expect(reachedResultCap([rows(20), rows(20), rows(7)])).toBe(false);
		expect(reachedResultCap([])).toBe(false);
	});
});
