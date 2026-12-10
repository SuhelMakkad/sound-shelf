/**
 * Agent search over Openverse. Openverse matches every word of `q`, so the
 * agent writes short keywords and puts requirements in filters. Filters that
 * Openverse supports go upstream; exact duration, licence and file checks run
 * here too, because upstream buckets and format indexes are coarser.
 *
 * One call costs at most two upstream searches: a fallback query when the
 * first finds nothing, or the next page when local filters leave too few.
 */

import { z } from "zod";
import {
	type Audio,
	type AudioLength,
	licenseTerms,
	MAX_PAGES,
	MAX_QUERY_LENGTH,
	PAGE_SIZE,
} from "#/lib/openverse";
import type { Catalog, SearchParams } from "./catalog";
import {
	audioFiles,
	directFile,
	FILE_TYPE_EXTENSIONS,
	FILE_TYPES,
	hasFileType,
} from "./files";

export const SOURCES = ["freesound", "jamendo", "wikimedia_audio"] as const;

export type Source = (typeof SOURCES)[number];

export const MAX_LIMIT = 20;
export const DEFAULT_LIMIT = 5;
export const UPSTREAM_BUDGET = 2;

export const filtersSchema = z.object({
	source: z.enum(SOURCES).optional(),
	requireCommercialUse: z.boolean().optional(),
	requireModification: z.boolean().optional(),
	requireNoAttribution: z.boolean().optional(),
	minSeconds: z.number().nonnegative().optional(),
	maxSeconds: z.number().nonnegative().optional(),
	fileType: z.enum(FILE_TYPES).optional(),
	directDownloadOnly: z.boolean().optional(),
});

export type SearchFilters = z.infer<typeof filtersSchema>;

/** Thrown for requests the agent must change; the message says how. */
export class SearchInputError extends Error {
	override readonly name = "SearchInputError";
}

// Openverse's `length` buckets, in seconds.
const LENGTH_BUCKETS: { value: AudioLength; min: number; max: number }[] = [
	{ value: "shortest", min: 0, max: 30 },
	{ value: "short", min: 30, max: 120 },
	{ value: "medium", min: 120, max: 600 },
	{ value: "long", min: 600, max: Number.POSITIVE_INFINITY },
];

/** Drops unset and false values so equal filters compare and encode equal. */
export function normalizeFilters(filters: SearchFilters): SearchFilters {
	const normalized: SearchFilters = {};

	for (const key of Object.keys(filters).sort() as (keyof SearchFilters)[]) {
		const value = filters[key];
		if (value === undefined || value === false) continue;

		Object.assign(normalized, { [key]: value });
	}

	if (
		normalized.minSeconds !== undefined &&
		normalized.maxSeconds !== undefined &&
		normalized.minSeconds > normalized.maxSeconds
	) {
		throw new SearchInputError(
			"min_seconds is greater than max_seconds; swap them or drop one.",
		);
	}

	if (normalized.minSeconds === 0) delete normalized.minSeconds;

	return normalized;
}

/** Every Openverse length bucket the duration range touches. */
export function lengthBuckets(minSeconds?: number, maxSeconds?: number) {
	if (minSeconds === undefined && maxSeconds === undefined) return [];

	const min = minSeconds ?? 0;
	const max = maxSeconds ?? Number.POSITIVE_INFINITY;
	// Openverse's bands are [min, max): exactly 120 s is "medium". A range
	// ending at 120 s still leaves that band out, because pulling in every
	// 2–10 min track to catch exact-boundary ones halves what a search finds.
	const buckets = LENGTH_BUCKETS.filter(
		(bucket) => bucket.min < max && bucket.max > min,
	);

	return buckets.length === LENGTH_BUCKETS.length
		? []
		: buckets.map((bucket) => bucket.value);
}

/** Whether a filter combination can never match, and why. */
export function impossibleReason(filters: SearchFilters) {
	const needsOriginal = filters.fileType && filters.fileType !== "mp3";

	if (
		filters.source === "freesound" &&
		filters.directDownloadOnly &&
		needsOriginal
	) {
		return `Freesound originals need a Freesound login, and its direct downloads are MP3 previews. Drop direct_download_only, use file_type "mp3", or search another source.`;
	}

	return null;
}

export function toOpenverseParams(
	query: string,
	filters: SearchFilters,
	page: number,
): SearchParams {
	const params: SearchParams = { q: query, page, page_size: PAGE_SIZE };

	if (filters.source) params.source = filters.source;

	const licenseTypes = [
		filters.requireCommercialUse && "commercial",
		filters.requireModification && "modification",
	].filter(Boolean);
	if (licenseTypes.length) params.license_type = licenseTypes.join(",");
	if (filters.requireNoAttribution) params.license = "cc0,pdm";

	const lengths = lengthBuckets(filters.minSeconds, filters.maxSeconds);
	if (lengths.length) params.length = lengths.join(",");

	if (filters.fileType) {
		// Openverse indexes a Freesound track by its originals' formats, so
		// `extension=mp3` would hide the MP3 preview every one of them has.
		const freesoundPreviewQualifies =
			filters.fileType === "mp3" &&
			(!filters.source || filters.source === "freesound");

		if (!freesoundPreviewQualifies) {
			params.extension = FILE_TYPE_EXTENSIONS[filters.fileType].join(",");
		}

		// Freesound's direct files are MP3 previews; skip it rather than
		// spend pages on results that will be filtered out.
		if (
			filters.directDownloadOnly &&
			filters.fileType !== "mp3" &&
			!filters.source
		) {
			params.excluded_source = "freesound";
		}
	}

	return params;
}

/** Checks Openverse's coarse filters exactly, against the record itself. */
export function matchesFilters(audio: Audio, filters: SearchFilters) {
	const terms = licenseTerms(audio);

	if (filters.source && audio.source !== filters.source) return false;
	if (filters.requireCommercialUse && !terms.commercial) return false;
	if (filters.requireModification && !terms.modification) return false;
	if (filters.requireNoAttribution && terms.attribution) return false;

	if (filters.minSeconds !== undefined || filters.maxSeconds !== undefined) {
		// An unknown duration cannot satisfy a duration requirement.
		if (audio.duration == null) return false;

		const seconds = audio.duration / 1000;
		if (filters.minSeconds !== undefined && seconds < filters.minSeconds)
			return false;
		if (filters.maxSeconds !== undefined && seconds > filters.maxSeconds)
			return false;
	}

	const files = audioFiles(audio);
	if (filters.fileType && !hasFileType(files, filters.fileType)) return false;
	if (filters.directDownloadOnly && !directFile(files, filters.fileType))
		return false;

	return true;
}

/**
 * Duplicate rows: the same record or the same file. Equal titles by the same
 * creator are often distinct takes of a short effect, so they are kept and
 * labelled as variants when presented.
 */
function duplicateKeys(audio: Audio) {
	return audio.url
		? [`id:${audio.id}`, `url:${audio.url}`]
		: [`id:${audio.id}`];
}

const STOPWORDS = new Set(
	"a an and the for of with in on to my our your some that this from by at as or into".split(
		" ",
	),
);

/**
 * Shorter queries to try after a search finds nothing. They are only
 * suggestions: running them is the agent's call.
 */
export function suggestQueries(query: string) {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	const content = words.filter((word) => !STOPWORDS.has(word));
	const candidates = [
		content.join(" "),
		content.slice(0, 3).join(" "),
		content.slice(0, 2).join(" "),
		content.slice(-2).join(" "),
		content[0],
	];
	const original = words.join(" ");

	return [...new Set(candidates)]
		.filter((candidate) => candidate && candidate !== original)
		.slice(0, 3);
}

// Cursors carry the whole search so a continuation cannot drift from it.
const cursorSchema = z.object({
	v: z.literal(1),
	q: z.string().min(1).max(MAX_QUERY_LENGTH),
	/** The query the agent asked for, when a fallback replaced it. */
	asked: z.string().max(MAX_QUERY_LENGTH).optional(),
	f: filtersSchema,
	p: z.number().int().min(1).max(MAX_PAGES),
	o: z.number().int().min(0).max(PAGE_SIZE),
});

type CursorState = z.infer<typeof cursorSchema>;

export function encodeCursor(state: CursorState) {
	const bytes = new TextEncoder().encode(JSON.stringify(state));
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);

	return btoa(binary)
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

export function decodeCursor(cursor: string): CursorState {
	try {
		const base64 = cursor.replace(/-/g, "+").replace(/_/g, "/");
		const binary = atob(base64);
		const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));

		return cursorSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
	} catch {
		throw new SearchInputError(
			"This cursor is invalid or expired. Start a new search without cursor.",
		);
	}
}

export interface SearchRequest {
	query?: string;
	fallbackQuery?: string;
	filters: SearchFilters;
	limit?: number;
	cursor?: string;
	/** The tool call's cancellation signal. */
	signal?: AbortSignal;
}

export interface SearchOutcome {
	query: string;
	/** The query the agent asked for, when the fallback ran instead. */
	askedQuery?: string;
	usedFallback: boolean;
	filters: SearchFilters;
	results: Audio[];
	/** Openverse's count for the effective query, capped at its depth limit. */
	totalMatches: number;
	/** Upstream rows checked against the filters in this call. */
	scanned: number;
	nextCursor?: string;
	/** Starting from a cursor: results shown before this call. */
	continued: boolean;
	suggestions: string[];
	impossible?: string;
}

function cleanQuery(query: string | undefined) {
	return query
		?.normalize("NFKC")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, MAX_QUERY_LENGTH);
}

function sameFilters(a: SearchFilters, b: SearchFilters) {
	return (
		JSON.stringify(normalizeFilters(a)) === JSON.stringify(normalizeFilters(b))
	);
}

/** Resolves the request into a starting point: fresh, or from a cursor. */
function startingPoint(request: SearchRequest) {
	const query = cleanQuery(request.query);
	const filters = normalizeFilters(request.filters);

	if (request.cursor) {
		const state = decodeCursor(request.cursor);
		const askedQueries = [state.q, state.asked].filter(Boolean);
		const queryConflicts = query && !askedQueries.includes(query);
		const filtersConflict =
			Object.keys(filters).length > 0 && !sameFilters(filters, state.f);

		if (queryConflicts || filtersConflict) {
			throw new SearchInputError(
				"This cursor continues a different search. Send the cursor alone (optionally with limit), or drop it to start a new search.",
			);
		}

		return { state, fresh: false };
	}

	if (!query) {
		throw new SearchInputError(
			'Give a query of 1–4 keywords, e.g. "rain window" or "calm piano".',
		);
	}

	return {
		state: { v: 1 as const, q: query, f: filters, p: 1, o: 0 },
		fresh: true,
	};
}

export async function searchAudio(
	catalog: Catalog,
	request: SearchRequest,
): Promise<SearchOutcome> {
	const { state, fresh } = startingPoint(request);
	const limit = Math.min(
		Math.max(1, request.limit ?? DEFAULT_LIMIT),
		MAX_LIMIT,
	);
	const filters = state.f;
	const fallback = cleanQuery(request.fallbackQuery);

	const outcome: SearchOutcome = {
		query: state.q,
		askedQuery: state.asked,
		usedFallback: state.asked !== undefined,
		filters,
		results: [],
		totalMatches: 0,
		scanned: 0,
		continued: !fresh,
		suggestions: [],
	};

	const impossible = impossibleReason(filters);
	if (impossible) return { ...outcome, impossible };

	const seen = new Set<string>();
	let page = state.p;
	let offset = state.o;
	let exhausted = false;

	for (let fetches = 0; fetches < UPSTREAM_BUDGET; fetches++) {
		// A cancelled call starts no further reads. A read already under way
		// finishes, since another call may be sharing it.
		request.signal?.throwIfAborted();

		const data = await catalog.search(
			toOpenverseParams(outcome.query, filters, page),
		);
		outcome.totalMatches = data.result_count;

		// Nothing matched the words at all: spend the second request on the
		// agent's broader fallback, once, at the start of a search.
		if (
			fresh &&
			fetches === 0 &&
			data.result_count === 0 &&
			fallback &&
			fallback.toLowerCase() !== outcome.query.toLowerCase()
		) {
			outcome.askedQuery = outcome.query;
			outcome.query = fallback;
			outcome.usedFallback = true;
			continue;
		}

		const rows = data.results;
		let index = offset;

		for (; index < rows.length && outcome.results.length < limit; index++) {
			const audio = rows[index];
			outcome.scanned++;

			if (!matchesFilters(audio, filters)) continue;

			const keys = duplicateKeys(audio);
			if (keys.some((key) => seen.has(key))) continue;

			for (const key of keys) seen.add(key);
			outcome.results.push(audio);
		}

		const lastPage = Math.min(data.page_count, MAX_PAGES);

		// Stopped inside the page: continue from the next unread row.
		if (index < rows.length) {
			offset = index;
			break;
		}

		if (rows.length === 0 || page >= lastPage) {
			exhausted = true;
			break;
		}

		page++;
		offset = 0;

		if (outcome.results.length >= limit) break;
	}

	if (!exhausted) {
		outcome.nextCursor = encodeCursor({
			v: 1,
			q: outcome.query,
			asked: outcome.askedQuery,
			f: filters,
			p: page,
			o: offset,
		});
	}

	if (outcome.results.length === 0 && outcome.totalMatches === 0) {
		outcome.suggestions = suggestQueries(outcome.askedQuery ?? outcome.query);
	}

	return outcome;
}

/** Applies the search filters to a list Openverse cannot filter, e.g. related. */
export function filterLocally(
	items: Audio[],
	filters: SearchFilters,
	limit: number,
) {
	const seen = new Set<string>();
	const results: Audio[] = [];

	for (const audio of items) {
		if (results.length >= limit) break;
		if (!matchesFilters(audio, filters)) continue;

		const keys = duplicateKeys(audio);
		if (keys.some((key) => seen.has(key))) continue;

		for (const key of keys) seen.add(key);
		results.push(audio);
	}

	return results;
}
