/**
 * The MCP tools. Descriptions are written for the calling model: they carry
 * the search advice an agent needs to succeed on its first call, because
 * many hosts never read server resources or prompts.
 */

import { toolDefinition } from "@tanstack/ai";
import type { MCPToolContext } from "@tanstack/ai-mcp/server";
import { z } from "zod";
import { isOpenverseError, MAX_QUERY_LENGTH } from "#/lib/openverse";
import { type Catalog, isAudioId } from "./catalog";
import { FILE_TYPES } from "./files";
import { renderDetail, renderRelated, renderSearch } from "./present";
import {
	DEFAULT_LIMIT,
	filterLocally,
	MAX_LIMIT,
	normalizeFilters,
	type SearchFilters,
	SearchInputError,
	searchAudio,
} from "./search";

/** What every tool call gets from the route via `server.handle`. */
export interface ToolServices extends Record<string, unknown> {
	catalog: Catalog;
	/** Public origin of this deployment, for listen links. */
	origin: string;
}

type Context = MCPToolContext<ToolServices>;

const READ_ONLY = {
	readOnlyHint: true,
	destructiveHint: false,
	idempotentHint: true,
	openWorldHint: true,
};

const idSchema = z
	.string()
	.trim()
	.describe(
		"Openverse audio id (a UUID) from search_audio or get_related_audio results.",
	);

const filterFields = {
	require_commercial_use: z
		.boolean()
		.optional()
		.describe("Only audio whose license allows commercial use."),
	require_modification: z
		.boolean()
		.optional()
		.describe(
			"Only audio that may be edited, remixed or adapted. Putting music in a video counts as modification under Creative Commons.",
		),
	require_no_attribution: z
		.boolean()
		.optional()
		.describe(
			"Only public-domain audio (CC0 or Public Domain Mark): no credit needed.",
		),
	min_seconds: z
		.number()
		.nonnegative()
		.optional()
		.describe("Shortest acceptable length in seconds."),
	max_seconds: z
		.number()
		.positive()
		.optional()
		.describe("Longest acceptable length in seconds."),
	file_type: z
		.enum(FILE_TYPES)
		.optional()
		.describe(
			"Format of a downloadable file. Freesound originals in this format need a free Freesound login; its MP3 previews do not.",
		),
	direct_download_only: z
		.boolean()
		.optional()
		.describe(
			"Only audio with a file (in file_type, if set) that downloads without any login. Use when you will fetch the file yourself.",
		),
};

const filterSchema = z.object(filterFields);

function toFilters(
	input: z.infer<typeof filterSchema> & { source?: string },
): SearchFilters {
	return normalizeFilters({
		source:
			input.source && input.source !== "all"
				? (input.source as SearchFilters["source"])
				: undefined,
		requireCommercialUse: input.require_commercial_use,
		requireModification: input.require_modification,
		requireNoAttribution: input.require_no_attribution,
		minSeconds: input.min_seconds,
		maxSeconds: input.max_seconds,
		fileType: input.file_type,
		directDownloadOnly: input.direct_download_only,
	});
}

function result(rendered: { text: string; structured: object }) {
	return {
		content: [{ type: "text" as const, text: rendered.text }],
		structuredContent: rendered.structured as Record<string, unknown>,
	};
}

function failure(text: string) {
	return { content: [{ type: "text" as const, text }], isError: true };
}

/** Explains upstream and input failures in terms the agent can act on. */
function explain(error: unknown, id?: string, signal?: AbortSignal) {
	if (error instanceof SearchInputError) return failure(error.message);
	if (signal?.aborted) return failure("The call was cancelled.");

	if (isOpenverseError(error)) {
		if (error.isRateLimited) {
			const wait = error.retryAfter
				? `${error.retryAfter} seconds`
				: "a minute";

			return failure(
				`Openverse is rate-limiting this server. Try again in ${wait}; results you already have stay valid.`,
			);
		}
		if (error.status === 401) {
			return failure(
				"Openverse refused this server's API credentials; it now searches anonymously. Try the call again.",
			);
		}
		if (error.isNotFound && id) {
			return failure(
				`No audio with id ${id}. Use an id from search_audio or get_related_audio results.`,
			);
		}
		if (error.isNetworkError || error.status >= 500) {
			console.error("[mcp] Openverse unavailable", error.status, error.detail);

			return failure(
				"Openverse is slow or unavailable right now. Try again shortly.",
			);
		}

		return failure(`Openverse rejected the request: ${error.message}`);
	}

	throw error;
}

function invalidId(id: string) {
	return isAudioId(id)
		? null
		: failure(
				`"${id}" is not an Openverse audio id. Ids are UUIDs like 8f1c2d3e-…; take one from search_audio results.`,
			);
}

export const searchAudioTool = toolDefinition({
	name: "search_audio",
	description: `Search millions of openly licensed songs, sound effects, ambiences and recordings (Creative Commons and public domain) from Openverse: Freesound, Jamendo and Wikimedia Commons.

How to search well:
- query: 1–4 keywords naming the sound, instrument or mood, e.g. "rain window", "calm piano", "coin pickup", "door slam". Every word must match, so sentences usually find nothing.
- Put requirements in the filters, not the query: license (require_*), length (min_seconds/max_seconds), format (file_type, direct_download_only) and source.
- Add fallback_query, a broader version (e.g. "coin" for "8-bit coin pickup"); it runs only if the query finds nothing.
- source: freesound = sound effects, ambiences, field recordings, loops; jamendo = full music tracks; wikimedia_audio = speech, pronunciations, historic and other recordings. Leave it unset to search all.

Matches come from titles and tags, not from listening. Offer the user 3–5 listen links to audition, mention credit or share-alike duties, and call get_audio for the exact attribution text and files. Continue with cursor for more results.`,
	inputSchema: z.object({
		query: z
			.string()
			.max(MAX_QUERY_LENGTH)
			.optional()
			.describe("1–4 keywords. Required unless cursor is given."),
		fallback_query: z
			.string()
			.max(MAX_QUERY_LENGTH)
			.optional()
			.describe("Broader keywords to run once if query finds nothing."),
		source: z
			.enum(["all", "freesound", "jamendo", "wikimedia_audio"])
			.optional()
			.describe("Catalog to search. Default all."),
		...filterFields,
		limit: z
			.number()
			.int()
			.min(1)
			.max(MAX_LIMIT)
			.optional()
			.describe(`Results to return, 1–${MAX_LIMIT}. Default ${DEFAULT_LIMIT}.`),
		cursor: z
			.string()
			.max(2000)
			.optional()
			.describe(
				"next cursor from an earlier search_audio result, to get more of the same search. Send it alone (limit allowed).",
			),
	}),
	metadata: { title: "Search audio", annotations: READ_ONLY },
}).server<Context>(async (input, ctx) => {
	const { catalog, origin } = ctx.context;

	try {
		const outcome = await searchAudio(catalog, {
			query: input.query,
			fallbackQuery: input.fallback_query,
			filters: toFilters(input),
			limit: input.limit,
			cursor: input.cursor,
			signal: ctx.abortSignal,
		});

		return result(renderSearch(outcome, origin));
	} catch (error) {
		return explain(error, undefined, ctx.abortSignal);
	}
});

export const getAudioTool = toolDefinition({
	name: "get_audio",
	description:
		"Full details for one audio result: the license and what it allows, ready-to-paste attribution text, every file (direct download, preview, or login-only original), source and creator pages, tags and audio specs. Use it before recommending or downloading a track.",
	inputSchema: z.object({ id: idSchema }),
	metadata: { title: "Get audio details", annotations: READ_ONLY },
}).server<Context>(async ({ id }, ctx) => {
	const { catalog, origin } = ctx.context;
	const invalid = invalidId(id);
	if (invalid) return invalid;

	try {
		return result(renderDetail(await catalog.detail(id), origin));
	} catch (error) {
		return explain(error, id);
	}
});

export const getRelatedAudioTool = toolDefinition({
	name: "get_related_audio",
	description:
		"More audio related to one result by shared metadata (tags, title words, creator), not by how it sounds. Checks up to 10 related tracks against the same license, length and file filters as search_audio. Use it to widen a good find; use search_audio for a new direction.",
	inputSchema: z.object({
		id: idSchema,
		...filterFields,
		limit: z
			.number()
			.int()
			.min(1)
			.max(10)
			.optional()
			.describe(`Results to return, 1–10. Default ${DEFAULT_LIMIT}.`),
	}),
	metadata: { title: "Get related audio", annotations: READ_ONLY },
}).server<Context>(async (input, ctx) => {
	const { catalog, origin } = ctx.context;
	const invalid = invalidId(input.id);
	if (invalid) return invalid;

	try {
		const filters = toFilters(input);
		const [source, related] = await Promise.all([
			catalog.detail(input.id),
			catalog.related(input.id),
		]);
		const results = filterLocally(
			related.filter((audio) => audio.id !== input.id),
			filters,
			input.limit ?? DEFAULT_LIMIT,
		);

		return result(
			renderRelated(source, results, related.length, filters, origin),
		);
	} catch (error) {
		return explain(error, input.id);
	}
});

export const TOOLS = [
	searchAudioTool,
	getAudioTool,
	getRelatedAudioTool,
] as const;
