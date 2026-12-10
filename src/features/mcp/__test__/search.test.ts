import { describe, expect, it } from "vitest";
import {
	decodeCursor,
	encodeCursor,
	filterLocally,
	lengthBuckets,
	matchesFilters,
	normalizeFilters,
	SearchInputError,
	searchAudio,
	suggestQueries,
	toOpenverseParams,
} from "../search";
import { fakeCatalog, makeAudio, page } from "./fake-catalog";

const freesoundWav = (overrides = {}) =>
	makeAudio({
		source: "freesound",
		provider: "freesound",
		filetype: "mp3",
		foreign_landing_url: "https://freesound.org/people/a/sounds/1/",
		alt_files: [
			{
				url: "https://freesound.org/apiv2/sounds/1/download/",
				filetype: "wav",
				bit_rate: null,
				filesize: null,
				sample_rate: null,
			},
		],
		...overrides,
	});

describe("toOpenverseParams", () => {
	it("maps every filter to Openverse parameters", () => {
		expect(
			toOpenverseParams(
				"coin",
				{
					source: "freesound",
					requireCommercialUse: true,
					requireModification: true,
					requireNoAttribution: true,
					maxSeconds: 20,
					fileType: "wav",
				},
				2,
			),
		).toEqual({
			q: "coin",
			page: 2,
			page_size: 20,
			source: "freesound",
			license_type: "commercial,modification",
			license: "cc0,pdm",
			length: "shortest",
			extension: "wav",
		});
	});

	it("keeps Freesound's MP3 previews in MP3 searches", () => {
		// Openverse indexes Freesound by its originals' formats (often WAV), so
		// an extension filter would hide previews that qualify.
		const mp3 = (source?: "freesound" | "jamendo" | "wikimedia_audio") =>
			toOpenverseParams("piano", { fileType: "mp3", source }, 1).extension;

		expect(mp3()).toBeUndefined();
		expect(mp3("freesound")).toBeUndefined();
		expect(mp3("jamendo")).toBe("mp3,mp32");
		expect(mp3("wikimedia_audio")).toBe("mp3,mp32");
	});

	it("skips Freesound when its login-only originals cannot qualify", () => {
		const params = toOpenverseParams(
			"rain",
			{ fileType: "flac", directDownloadOnly: true },
			1,
		);

		expect(params.excluded_source).toBe("freesound");
	});
});

describe("lengthBuckets", () => {
	it("picks every bucket the range touches, and none for no range", () => {
		expect(lengthBuckets(undefined, 120)).toEqual(["shortest", "short"]);
		expect(lengthBuckets(45, 200)).toEqual(["short", "medium"]);
		expect(lengthBuckets(700)).toEqual(["long"]);
		expect(lengthBuckets(0)).toEqual([]);
		expect(lengthBuckets()).toEqual([]);
	});
});

describe("normalizeFilters", () => {
	it("drops false values and rejects an inverted range", () => {
		expect(
			normalizeFilters({ requireCommercialUse: false, minSeconds: 0 }),
		).toEqual({});
		expect(() => normalizeFilters({ minSeconds: 60, maxSeconds: 10 })).toThrow(
			SearchInputError,
		);
	});
});

describe("matchesFilters", () => {
	it("checks duration exactly and fails unknown durations", () => {
		expect(
			matchesFilters(makeAudio({ duration: 90_000 }), { maxSeconds: 60 }),
		).toBe(false);
		expect(
			matchesFilters(makeAudio({ duration: null }), { maxSeconds: 60 }),
		).toBe(false);
		expect(
			matchesFilters(makeAudio({ duration: 30_000 }), { maxSeconds: 60 }),
		).toBe(true);
	});

	it("re-checks licences with the explicit matrix", () => {
		const sampling = makeAudio({ license: "sampling+" });

		expect(matchesFilters(sampling, { requireModification: true })).toBe(false);
		expect(matchesFilters(sampling, { requireCommercialUse: true })).toBe(
			false,
		);
		expect(
			matchesFilters(makeAudio({ license: "by" }), {
				requireNoAttribution: true,
			}),
		).toBe(false);
	});

	it("enforces the source, so related results respect it too", () => {
		const jamendo = makeAudio({ source: "jamendo" });

		expect(matchesFilters(jamendo, { source: "freesound" })).toBe(false);
	});

	it("distinguishes login-only originals from direct files", () => {
		const audio = freesoundWav();

		expect(matchesFilters(audio, { fileType: "wav" })).toBe(true);
		expect(
			matchesFilters(audio, { fileType: "wav", directDownloadOnly: true }),
		).toBe(false);
		// The MP3 preview downloads directly.
		expect(matchesFilters(audio, { directDownloadOnly: true })).toBe(true);
	});
});

describe("cursor", () => {
	it("round-trips and rejects tampering", () => {
		const state = {
			v: 1 as const,
			q: "rain",
			f: { maxSeconds: 30 },
			p: 2,
			o: 5,
		};

		expect(decodeCursor(encodeCursor(state))).toEqual(state);
		expect(() => decodeCursor("not-a-cursor")).toThrow(SearchInputError);
		expect(() => decodeCursor(encodeCursor({ ...state, p: 99 }))).toThrow(
			SearchInputError,
		);
	});
});

describe("suggestQueries", () => {
	it("offers shorter keyword queries", () => {
		expect(suggestQueries("calm piano music for meditation app")).toEqual([
			"calm piano music meditation app",
			"calm piano music",
			"calm piano",
		]);
		expect(suggestQueries("rain")).toEqual([]);
	});
});

describe("searchAudio", () => {
	it("runs the fallback once when the query finds nothing", async () => {
		const hit = makeAudio();
		const { catalog, searches } = fakeCatalog((params) =>
			params.q === "coin" ? page([hit]) : page([]),
		);

		const outcome = await searchAudio(catalog, {
			query: "8-bit coin pickup",
			fallbackQuery: "coin",
			filters: {},
		});

		expect(searches.map((params) => params.q)).toEqual([
			"8-bit coin pickup",
			"coin",
		]);
		expect(outcome).toMatchObject({
			query: "coin",
			askedQuery: "8-bit coin pickup",
			usedFallback: true,
			results: [hit],
		});
	});

	it("suggests shorter queries when nothing matches and there is no fallback", async () => {
		const { catalog, searches } = fakeCatalog(() => page([]));

		const outcome = await searchAudio(catalog, {
			query: "soft rain on a window",
			filters: {},
		});

		expect(searches).toHaveLength(1);
		expect(outcome.suggestions[0]).toBe("soft rain window");
		expect(outcome.nextCursor).toBeUndefined();
	});

	it("reads the next page when filters reject a page, within two requests", async () => {
		const long = () => makeAudio({ duration: 600_000 });
		const { catalog, searches } = fakeCatalog((params) =>
			page(Array.from({ length: 20 }, long), {
				page: Number(params.page),
				pageCount: 12,
				total: 240,
			}),
		);

		const outcome = await searchAudio(catalog, {
			query: "ambient",
			filters: { maxSeconds: 60 },
		});

		expect(searches).toHaveLength(2);
		expect(outcome.results).toHaveLength(0);
		expect(outcome.scanned).toBe(40);
		expect(decodeCursor(outcome.nextCursor ?? "")).toMatchObject({
			p: 3,
			o: 0,
		});
	});

	it("starts no further reads once the call is cancelled", async () => {
		const controller = new AbortController();
		const long = () => makeAudio({ duration: 600_000 });
		const { catalog, searches } = fakeCatalog((params) => {
			// Cancelled while the first page was being read.
			controller.abort();

			return page(Array.from({ length: 20 }, long), {
				page: Number(params.page),
				pageCount: 12,
				total: 240,
			});
		});

		await expect(
			searchAudio(catalog, {
				query: "ambient",
				filters: { maxSeconds: 60 },
				signal: controller.signal,
			}),
		).rejects.toThrow();
		expect(searches).toHaveLength(1);
	});

	it("continues from the exact row a cursor points at", async () => {
		const rows = Array.from({ length: 20 }, () => makeAudio());
		const { catalog } = fakeCatalog(() =>
			page(rows, { pageCount: 2, total: 40 }),
		);

		const first = await searchAudio(catalog, {
			query: "rain",
			filters: {},
			limit: 5,
		});
		const second = await searchAudio(catalog, {
			cursor: first.nextCursor,
			filters: {},
			limit: 5,
		});

		expect(first.results).toEqual(rows.slice(0, 5));
		expect(second.results).toEqual(rows.slice(5, 10));
		expect(second.continued).toBe(true);
	});

	it("accepts a cursor sent with the same search, rejects a different one", async () => {
		const { catalog } = fakeCatalog(() =>
			page(
				Array.from({ length: 20 }, () => makeAudio()),
				{ pageCount: 3 },
			),
		);
		const first = await searchAudio(catalog, {
			query: "rain",
			filters: { maxSeconds: 300 },
			limit: 2,
		});

		await expect(
			searchAudio(catalog, {
				query: "rain",
				cursor: first.nextCursor,
				filters: { maxSeconds: 300 },
			}),
		).resolves.toMatchObject({ continued: true });

		await expect(
			searchAudio(catalog, {
				query: "thunder",
				cursor: first.nextCursor,
				filters: {},
			}),
		).rejects.toThrow(SearchInputError);
	});

	it("skips the request when the filters cannot match", async () => {
		const { catalog, searches } = fakeCatalog(() => page([]));

		const outcome = await searchAudio(catalog, {
			query: "coin",
			filters: {
				source: "freesound",
				fileType: "wav",
				directDownloadOnly: true,
			},
		});

		expect(searches).toHaveLength(0);
		expect(outcome.impossible).toMatch(/Freesound login/);
	});

	it("drops repeats of the same record or file", async () => {
		const audio = makeAudio();
		const sameFile = makeAudio({ url: audio.url });
		const { catalog } = fakeCatalog(() => page([audio, audio, sameFile]));

		const outcome = await searchAudio(catalog, { query: "x", filters: {} });

		expect(outcome.results).toEqual([audio]);
	});

	it("requires a query or a cursor", async () => {
		const { catalog } = fakeCatalog(() => page([]));

		await expect(
			searchAudio(catalog, { query: "  ", filters: {} }),
		).rejects.toThrow(SearchInputError);
	});
});

describe("filterLocally", () => {
	it("applies filters and the limit to unfiltered lists", () => {
		const items = [
			makeAudio({ license: "by-nc" }),
			makeAudio({ license: "cc0" }),
			makeAudio({ license: "by" }),
		];

		expect(
			filterLocally(items, { requireCommercialUse: true }, 1).map(
				(audio) => audio.license,
			),
		).toEqual(["cc0"]);
	});
});
