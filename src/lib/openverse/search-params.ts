/**
 * The app-level audio search model. It is what lives in the URL, is used in
 * query keys, and maps 1:1 onto Openverse API query parameters.
 */

export interface Option<T extends string> {
	value: T;
	label: string;
	description?: string;
}

// Only categories that currently return results are offered; the API also
// accepts audiobook, podcast, sound_effect and news, but they are empty.
export const CATEGORY_OPTIONS = [
	{ value: "music", label: "Music" },
	{ value: "pronunciation", label: "Pronunciation" },
] as const satisfies readonly Option<string>[];

export const SOURCE_OPTIONS = [
	{
		value: "jamendo",
		label: "Jamendo",
		description: "Independent music",
	},
	{
		value: "freesound",
		label: "Freesound",
		description: "Sound effects & field recordings",
	},
	{
		value: "wikimedia_audio",
		label: "Wikimedia Commons",
		description: "Speech, history & archives",
	},
] as const satisfies readonly Option<string>[];

export const LENGTH_OPTIONS = [
	{ value: "shortest", label: "Under 30 sec" },
	{ value: "short", label: "30 sec – 2 min" },
	{ value: "medium", label: "2 – 10 min" },
	{ value: "long", label: "Over 10 min" },
] as const satisfies readonly Option<string>[];

// Independent requirements: selecting both keeps only licenses that allow both.
export const LICENSE_TYPE_OPTIONS = [
	{ value: "commercial", label: "Commercial use" },
	{ value: "modification", label: "Modify or adapt" },
] as const satisfies readonly Option<string>[];

export type AudioCategory = (typeof CATEGORY_OPTIONS)[number]["value"];
export type AudioSource = (typeof SOURCE_OPTIONS)[number]["value"];
export type AudioLength = (typeof LENGTH_OPTIONS)[number]["value"];
export type LicenseType = (typeof LICENSE_TYPE_OPTIONS)[number]["value"];

export interface AudioSearch {
	q?: string;
	category?: AudioCategory;
	source?: AudioSource;
	length?: AudioLength;
	/** Canonical comma list of `LicenseType`s in option order, e.g. "commercial,modification". */
	license_type?: string;
}

export const AUDIO_SEARCH_FILTER_KEYS = [
	"category",
	"source",
	"length",
	"license_type",
] as const satisfies readonly (keyof AudioSearch)[];

export type AudioSearchFilterKey = (typeof AUDIO_SEARCH_FILTER_KEYS)[number];

/** Openverse caps page size at 20 for anonymous clients. */
export const PAGE_SIZE = 20;

/** Openverse caps anonymous pagination depth at 240 results. */
export const MAX_RESULTS = 240;

export const MAX_PAGES = MAX_RESULTS / PAGE_SIZE;

/**
 * Whether a search that has no next page stopped at Openverse's depth limit
 * rather than running out of matches. Counts the rows fetched, not the
 * deduplicated rows on screen.
 */
export function reachedResultCap(pages: { results: unknown[] }[]) {
	const fetched = pages.reduce((sum, page) => sum + page.results.length, 0);

	return fetched >= MAX_RESULTS;
}

export const MAX_QUERY_LENGTH = 200;

function pick<T extends string>(
	options: readonly Option<T>[],
	value: unknown,
): T | undefined {
	return options.find((option) => option.value === value)?.value;
}

/** Splits a comma list into known license types, in canonical option order. */
export function parseLicenseTypes(value: unknown): LicenseType[] {
	if (typeof value !== "string" && !Array.isArray(value)) return [];

	const requested = new Set(
		(Array.isArray(value) ? value : value.split(",")).map((item) =>
			String(item).trim(),
		),
	);

	return LICENSE_TYPE_OPTIONS.map((option) => option.value).filter((type) =>
		requested.has(type),
	);
}

export function serializeLicenseTypes(types: readonly LicenseType[]) {
	return parseLicenseTypes([...types]).join(",") || undefined;
}

/**
 * Parses untrusted input (the URL) into a normalised search. Unknown values
 * are dropped instead of throwing so a bad link still renders a page.
 */
export function parseAudioSearch(raw: Record<string, unknown>): AudioSearch {
	// The router JSON-parses search values, so `q=1999` arrives as a number.
	const q =
		typeof raw.q === "string" ||
		typeof raw.q === "number" ||
		typeof raw.q === "boolean"
			? String(raw.q).trim().slice(0, MAX_QUERY_LENGTH)
			: "";

	return compactSearch({
		q,
		category: pick(CATEGORY_OPTIONS, raw.category),
		source: pick(SOURCE_OPTIONS, raw.source),
		length: pick(LENGTH_OPTIONS, raw.length),
		license_type: serializeLicenseTypes(parseLicenseTypes(raw.license_type)),
	});
}

/** Removes empty keys so equal searches produce equal URLs and query keys. */
export function compactSearch(search: AudioSearch): AudioSearch {
	const result: AudioSearch = {};

	if (search.q?.trim()) result.q = search.q.trim();
	if (search.category) result.category = search.category;
	if (search.source) result.source = search.source;
	if (search.length) result.length = search.length;
	if (search.license_type) result.license_type = search.license_type;

	return result;
}

export function countActiveFilters(search: AudioSearch) {
	return AUDIO_SEARCH_FILTER_KEYS.filter((key) => search[key]).length;
}

export function labelFor<T extends string>(
	options: readonly Option<T>[],
	value: T | undefined,
) {
	return options.find((option) => option.value === value)?.label;
}

export function toApiParams(search: AudioSearch, page: number) {
	return {
		...compactSearch(search),
		page,
		page_size: PAGE_SIZE,
	};
}
