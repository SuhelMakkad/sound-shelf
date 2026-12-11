import { describe, expect, it } from "vitest";
import { makeTrack } from "#/test/fixtures";
import { describeFilters, listName, trackParams } from "../events";

describe("trackParams", () => {
	it("describes a track by id, title, source, license and length", () => {
		expect(trackParams(makeTrack({ id: "abc", title: "Rain" }))).toEqual({
			track_id: "abc",
			track_title: "Rain",
			track_source: "Jamendo",
			track_license: "by 4.0",
			track_duration_sec: 120,
		});
	});

	it("leaves out what the record lacks", () => {
		const params = trackParams(
			makeTrack({ title: null, license_version: null, duration: null }),
		);

		expect(params.track_title).toBe("Untitled");
		expect(params.track_license).toBe("by");
		expect(params.track_duration_sec).toBeUndefined();
	});
});

describe("listName", () => {
	it("keeps the kind of list and drops its specifics", () => {
		expect(listName("Search · rain on a tin roof")).toBe("Search");
		expect(listName("Related · Thunder")).toBe("Related");
		expect(listName("Liked tracks")).toBe("Liked tracks");
	});

	it("names a queue with no list", () => {
		expect(listName(null)).toBe("Single track");
		expect(listName("")).toBe("Single track");
	});
});

describe("describeFilters", () => {
	it("lists active filters in a stable order, without the query", () => {
		expect(
			describeFilters({
				q: "rain",
				source: "freesound",
				license_type: "commercial,modification",
				length: undefined,
			}),
		).toBe("license_type:commercial,modification;source:freesound");
	});

	it("is empty with no filters", () => {
		expect(describeFilters({ q: "rain" })).toBe("");
	});
});
