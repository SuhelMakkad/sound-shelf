import { describe, expect, it } from "vitest";
import {
	cleanParams,
	gtagInitScript,
	parseMeasurementId,
	withDebugMode,
} from "../gtag";

describe("parseMeasurementId", () => {
	it("accepts a GA4 measurement ID", () => {
		expect(parseMeasurementId(" G-AB12CD34EF ")).toBe("G-AB12CD34EF");
	});

	it("turns analytics off for anything else", () => {
		expect(parseMeasurementId(undefined)).toBeNull();
		expect(parseMeasurementId("")).toBeNull();
		expect(parseMeasurementId("UA-12345-1")).toBeNull();
		expect(parseMeasurementId('G-1");alert(1)//')).toBeNull();
	});
});

describe("cleanParams", () => {
	it("drops empty values and shortens long ones", () => {
		const long = "x".repeat(150);

		expect(
			cleanParams({
				track_title: long,
				search_term: "",
				list_name: undefined,
				error: null,
				percent: 0,
				fatal: false,
			}),
		).toEqual({ track_title: "x".repeat(100), percent: 0, fatal: false });
	});

	it("replaces email addresses, plain or encoded in a URL", () => {
		expect(
			cleanParams({
				search_term: "loops for jo.doe+music@example.co.uk",
				page_location:
					"https://soundshelf.hostleaf.cloud/search?q=jo%40example.com&source=freesound",
				track_title: "Track 220519_0361 @ 120bpm",
			}),
		).toEqual({
			search_term: "loops for [email]",
			page_location:
				"https://soundshelf.hostleaf.cloud/search?q=[email]&source=freesound",
			track_title: "Track 220519_0361 @ 120bpm",
		});
	});

	it("keeps page parameters whole, since GA allows them to be longer", () => {
		const location = `https://soundshelf.hostleaf.cloud/search?q=${"a".repeat(150)}`;

		expect(cleanParams({ page_location: location })).toEqual({
			page_location: location,
		});
	});
});

describe("gtagInitScript", () => {
	/** Runs the script as a browser would, returning each gtag() call. */
	function run(script: string) {
		const dataLayer: unknown[] = [];

		// In a page, `dataLayer` is the global the script's first line sets.
		new Function("window", "dataLayer", script)({ dataLayer }, dataLayer);

		return dataLayer.map((args) => Array.from(args as ArrayLike<unknown>));
	}

	it("denies ad signals, then configures GA without its own page views", () => {
		const calls = run(gtagInitScript("G-TEST1"));

		expect(calls[0]).toEqual([
			"consent",
			"default",
			{
				ad_storage: "denied",
				ad_user_data: "denied",
				ad_personalization: "denied",
				analytics_storage: "granted",
			},
		]);
		expect(calls[1][0]).toBe("js");
		expect(calls[2]).toEqual([
			"config",
			"G-TEST1",
			{
				send_page_view: false,
				allow_google_signals: false,
				allow_ad_personalization_signals: false,
			},
		]);
	});
});

describe("withDebugMode", () => {
	it("marks each development event, and leaves others untouched", () => {
		expect(withDebugMode({ percent: 25 }, true)).toEqual({
			percent: 25,
			debug_mode: true,
		});

		// GA treats debug_mode: false as on, so it must be left out entirely.
		expect(withDebugMode({ percent: 25 }, false)).toEqual({ percent: 25 });
	});
});
