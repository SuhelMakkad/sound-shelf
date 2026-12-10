import { describe, expect, it } from "vitest";
import {
	allowsCommercialUse,
	displaySource,
	formatDurationMs,
	formatLicense,
	formatSeconds,
	isPublicDomain,
	isSensitive,
	uniqueTagNames,
} from "../format";

describe("durations", () => {
	it("formats milliseconds and seconds", () => {
		expect(formatDurationMs(10_193)).toBe("0:10");
		expect(formatDurationMs(294_000)).toBe("4:54");
		expect(formatSeconds(3_725)).toBe("1:02:05");
	});

	it("handles missing or invalid values", () => {
		expect(formatDurationMs(null)).toBe("–:––");
		expect(formatSeconds(Number.NaN)).toBe("0:00");
		expect(formatSeconds(-3)).toBe("0:00");
	});
});

describe("licenses", () => {
	it("names licenses", () => {
		expect(formatLicense({ license: "by", license_version: "4.0" })).toBe(
			"CC BY 4.0",
		);
		expect(formatLicense({ license: "by-nc-sa", license_version: "3.0" })).toBe(
			"CC BY-NC-SA 3.0",
		);
		expect(formatLicense({ license: "cc0", license_version: "1.0" })).toBe(
			"CC0",
		);
		expect(formatLicense({ license: "pdm", license_version: null })).toBe(
			"Public Domain",
		);
	});

	it("classifies usage", () => {
		expect(isPublicDomain({ license: "cc0" })).toBe(true);
		expect(isPublicDomain({ license: "by" })).toBe(false);
		expect(allowsCommercialUse({ license: "by-nc" })).toBe(false);
		expect(allowsCommercialUse({ license: "by-sa" })).toBe(true);
	});
});

describe("display helpers", () => {
	it("labels sources", () => {
		expect(displaySource("wikimedia_audio")).toBe("Wikimedia Commons");
		expect(displaySource("some_new_source")).toBe("some new source");
		expect(displaySource(null)).toBe("Unknown source");
	});

	it("deduplicates tags case-insensitively", () => {
		const tags = ["Piano", "piano", " melody ", "", "Chords"].map((name) => ({
			name,
			accuracy: null,
		}));

		expect(uniqueTagNames({ tags })).toEqual(["Piano", "melody", "Chords"]);
		expect(uniqueTagNames({ tags }, 2)).toEqual(["Piano", "melody"]);
	});
});

describe("isSensitive", () => {
	it("reads both the provider flag and Openverse's own flags", () => {
		expect(isSensitive({ mature: false })).toBe(false);
		expect(isSensitive({ mature: false, unstable__sensitivity: [] })).toBe(
			false,
		);
		expect(isSensitive({ mature: true })).toBe(true);
		expect(
			isSensitive({ mature: false, unstable__sensitivity: ["sensitive_text"] }),
		).toBe(true);
	});
});
