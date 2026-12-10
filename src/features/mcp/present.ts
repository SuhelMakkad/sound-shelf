/**
 * Turns Openverse records into what an agent reads: short text rows it can
 * quote to the user, and the same facts as structured data. Strings from
 * providers are bounded so one odd record cannot flood the context.
 */

import {
	type Audio,
	attributionText,
	describeLicense,
	displayCreator,
	displaySource,
	displayTitle,
	formatDurationMs,
	formatLicense,
	isSensitive,
	licenseTerms,
	uniqueTagNames,
} from "#/lib/openverse";
import {
	type AudioFile,
	audioFiles,
	boundedUrl,
	directFile,
	type FileType,
} from "./files";
import type { SearchFilters, SearchOutcome } from "./search";

const MAX_TITLE = 120;
const MAX_TAG = 32;
const MAX_LABEL = 60;
const DETAIL_GENRES = 5;
/**
 * Credits longer than this are not shown: they are a provider's data error,
 * and a cut-down credit would not satisfy the license. The listen page has
 * the full text.
 */
const MAX_ATTRIBUTION = 1_000;
const ROW_TAGS = 5;
const DETAIL_TAGS = 20;

function clip(text: string, max: number) {
	const single = text.replace(/\s+/g, " ").trim();

	return single.length > max ? `${single.slice(0, max - 1)}…` : single;
}

/** "0.4s" for short effects, where m:ss would read "0:00". */
export function formatLength(ms: number | null | undefined) {
	if (ms != null && Number.isFinite(ms) && ms < 10_000) {
		return `${(ms / 1000).toFixed(1)}s`;
	}

	return formatDurationMs(ms);
}

function formatSize(bytes: number) {
	return bytes < 1_000_000
		? `${Math.max(1, Math.round(bytes / 1000))} KB`
		: `${(bytes / 1_000_000).toFixed(1)} MB`;
}

export function listenUrl(origin: string, id: string) {
	return `${origin}/audio/${id}`;
}

export interface LicenseSummary {
	code: string;
	name: string;
	url: string | null;
	commercial_use: boolean;
	modification: boolean;
	attribution_required: boolean;
	share_alike: boolean;
	summary: string;
}

export function licenseSummary(audio: Audio): LicenseSummary {
	const terms = licenseTerms(audio);

	return {
		code: clip(audio.license, MAX_LABEL),
		name: clip(formatLicense(audio), MAX_LABEL),
		url: boundedUrl(audio.license_url),
		commercial_use: terms.commercial,
		modification: terms.modification,
		attribution_required: terms.attribution,
		share_alike: terms.shareAlike,
		summary: describeLicense(audio),
	};
}

/** "credit required, commercial OK, edits OK" */
function obligations(audio: Audio) {
	const terms = licenseTerms(audio);

	return [
		terms.attribution ? "credit required" : "no credit needed",
		terms.commercial ? "commercial OK" : "non-commercial only",
		terms.modification ? "edits OK" : "no edits",
		terms.shareAlike && "share alike",
	]
		.filter(Boolean)
		.join(", ");
}

function describeFile(file: AudioFile) {
	const format = file.format.toUpperCase();

	if (file.kind === "preview") return `${format} preview`;

	return file.requiresLogin
		? `${format} original (free Freesound login)`
		: `${format} file`;
}

export interface Candidate {
	id: string;
	title: string;
	creator: string;
	duration_seconds: number | null;
	source: string;
	license: LicenseSummary;
	tags: string[];
	listen_url: string;
	preview_url: string | null;
	download: { format: string; url: string; requires_login: boolean } | null;
	sensitive: boolean;
}

/**
 * The file to offer. A requested format wins, even when it needs a login, so
 * a WAV search never hands back an MP3; otherwise a directly downloadable
 * file wins. A preview in another format is reported alongside.
 */
export function pickFiles(audio: Audio, fileType?: FileType) {
	const files = audioFiles(audio);
	const inFormat = fileType
		? files.filter((file) => file.format === fileType)
		: [];
	const offered =
		directFile(inFormat) ??
		inFormat[0] ??
		directFile(files) ??
		files.find((file) => file.requiresLogin);
	const preview = files.find(
		(file) => file.kind === "preview" && file !== offered,
	);
	const loginOriginal = files.find(
		(file) => file.requiresLogin && file !== offered,
	);

	return {
		files,
		offered,
		extra: offered?.requiresLogin ? preview : loginOriginal,
	};
}

export function toCandidate(
	audio: Audio,
	origin: string,
	fileType?: FileType,
): Candidate {
	const { offered } = pickFiles(audio, fileType);

	return {
		id: audio.id,
		title: clip(displayTitle(audio), MAX_TITLE),
		creator: clip(displayCreator(audio), MAX_TITLE),
		duration_seconds:
			audio.duration == null ? null : Math.round(audio.duration / 100) / 10,
		source: clip(audio.source ?? "unknown", MAX_LABEL),
		license: licenseSummary(audio),
		tags: uniqueTagNames(audio, ROW_TAGS).map((tag) => clip(tag, MAX_TAG)),
		listen_url: listenUrl(origin, audio.id),
		preview_url: boundedUrl(audio.url),
		download: offered
			? {
					format: offered.format,
					url: offered.url,
					requires_login: offered.requiresLogin,
				}
			: null,
		sensitive: isSensitive(audio),
	};
}

function fileNote(audio: Audio, fileType?: FileType) {
	const { offered, extra } = pickFiles(audio, fileType);
	if (!offered) return "no file listed";

	const note = `${describeFile(offered)}: ${offered.url}`;

	return extra ? `${note} · ${describeFile(extra)}: ${extra.url}` : note;
}

/** "another take of #2" when an earlier row has the same title and creator. */
function variantNote(results: Audio[], index: number) {
	const key = (audio: Audio) =>
		`${displayTitle(audio).toLowerCase()}|${displayCreator(audio).toLowerCase()}`;
	const earlier = results.findIndex(
		(audio, position) => position < index && key(audio) === key(results[index]),
	);

	return earlier === -1 ? "" : ` · another take of #${earlier + 1}`;
}

function candidateRow(
	results: Audio[],
	candidates: Candidate[],
	index: number,
	fileType?: FileType,
) {
	const audio = results[index];
	const candidate = candidates[index];
	const tags = candidate.tags.length
		? ` · tags: ${candidate.tags.join(", ")}`
		: "";

	return [
		`${index + 1}. ${candidate.title} — ${candidate.creator} · ${formatLength(audio.duration)} · ${clip(displaySource(audio.source), MAX_LABEL)}${candidate.sensitive ? " · flagged sensitive" : ""}${variantNote(results, index)}`,
		`   ${candidate.license.name}: ${obligations(audio)}${tags}`,
		`   id: ${candidate.id} · listen: ${candidate.listen_url}`,
		`   file: ${fileNote(audio, fileType)}`,
	].join("\n");
}

function describeFilters(filters: SearchFilters) {
	const parts: string[] = [];

	if (filters.source) parts.push(displaySource(filters.source));
	if (filters.requireCommercialUse) parts.push("commercial use");
	if (filters.requireModification) parts.push("modification allowed");
	if (filters.requireNoAttribution) parts.push("no attribution");
	if (filters.minSeconds !== undefined || filters.maxSeconds !== undefined) {
		const min = filters.minSeconds ?? 0;
		parts.push(
			filters.maxSeconds === undefined
				? `≥ ${min}s`
				: `${min}–${filters.maxSeconds}s`,
		);
	}
	if (filters.fileType) parts.push(filters.fileType.toUpperCase());
	if (filters.directDownloadOnly) parts.push("direct download");

	return parts.length ? ` (filters: ${parts.join(", ")})` : "";
}

function countLabel(total: number) {
	return total >= 240 ? "240+" : String(total);
}

export function renderSearch(outcome: SearchOutcome, origin: string) {
	const candidates = outcome.results.map((audio) =>
		toCandidate(audio, origin, outcome.filters.fileType),
	);
	const lines: string[] = [];
	const filterText = describeFilters(outcome.filters);

	if (outcome.impossible) {
		lines.push(`No search ran: ${outcome.impossible}`);
	} else if (outcome.usedFallback) {
		lines.push(
			`"${outcome.askedQuery}" matched nothing, so the fallback "${outcome.query}" ran${filterText}: ${countLabel(outcome.totalMatches)} matches.`,
		);
	} else {
		lines.push(
			`"${outcome.query}"${filterText}: ${countLabel(outcome.totalMatches)} matches${outcome.continued ? " (continued)" : ""}.`,
		);
	}

	if (candidates.length) {
		lines.push("");
		outcome.results.forEach((_, index) => {
			lines.push(
				candidateRow(
					outcome.results,
					candidates,
					index,
					outcome.filters.fileType,
				),
			);
		});
	} else if (!outcome.impossible) {
		if (outcome.totalMatches === 0) {
			lines.push(
				filterText
					? "Nothing matched these words with these filters. Every word must match, so try fewer words or relax a filter."
					: "Every word must match, so long phrases often find nothing.",
			);
			if (
				outcome.filters.directDownloadOnly &&
				outcome.filters.fileType &&
				outcome.filters.fileType !== "mp3"
			) {
				lines.push(
					"direct_download_only with this file_type skips Freesound, the main source of sound effects, because its originals need a login.",
				);
			}
			if (outcome.suggestions.length) {
				lines.push(
					`Try: ${outcome.suggestions.map((query) => `"${query}"`).join(", ")}.`,
				);
			}
		} else {
			lines.push(
				`Checked ${outcome.scanned} results; none passed the exact filters (duration, license, file).${outcome.nextCursor ? " Continue with the cursor to check more," : ""} or relax a filter.`,
			);
		}
	}

	lines.push("");
	if (outcome.nextCursor) {
		lines.push(`More: call search_audio with cursor "${outcome.nextCursor}".`);
	}
	if (candidates.length) {
		lines.push(
			"Matches come from titles and tags, not from listening: share the listen links so the user can audition them. get_audio gives the attribution text and every file.",
		);
	}

	return {
		text: lines.join("\n").trim(),
		structured: {
			query: outcome.query,
			asked_query: outcome.askedQuery ?? null,
			used_fallback: outcome.usedFallback,
			filters: outcome.filters,
			total_matches: outcome.totalMatches,
			scanned: outcome.scanned,
			next_cursor: outcome.nextCursor ?? null,
			suggested_queries: outcome.suggestions,
			results: candidates,
		},
	};
}

export function renderDetail(audio: Audio, origin: string) {
	const candidate = toCandidate(audio, origin);
	const license = candidate.license;
	const files = audioFiles(audio);
	const tags = uniqueTagNames(audio, DETAIL_TAGS).map((tag) =>
		clip(tag, MAX_TAG),
	);
	const genres = (audio.genres ?? [])
		.slice(0, DETAIL_GENRES)
		.map((genre) => clip(genre, MAX_TAG));
	const album = audio.audio_set?.title
		? clip(audio.audio_set.title, MAX_TITLE)
		: null;
	const sourcePage = boundedUrl(audio.foreign_landing_url);
	const creatorPage = boundedUrl(audio.creator_url);

	const fullCredit = attributionText(audio);
	const credit = fullCredit.length <= MAX_ATTRIBUTION ? fullCredit : null;
	const creditLine = credit
		? license.attribution_required
			? `Attribution (required, paste as is): ${credit}`
			: `Attribution: not required; optional credit: ${credit}`
		: `Attribution${license.attribution_required ? " (required)" : ""}: the credit text is ${fullCredit.length.toLocaleString("en")} characters, too long to show here. Copy it from the listen page.`;

	const specs = [
		audio.sample_rate && `${(audio.sample_rate / 1000).toFixed(1)} kHz`,
		audio.bit_rate && `${Math.round(audio.bit_rate / 1000)} kbps`,
		audio.filesize && formatSize(audio.filesize),
	].filter(Boolean);

	const lines = [
		`${candidate.title} — ${candidate.creator}`,
		`${clip(displaySource(audio.source), MAX_LABEL)} · ${formatLength(audio.duration)}${genres.length ? ` · ${genres.slice(0, 3).join(", ")}` : ""}${album ? ` · from ${album}` : ""}`,
		"",
		`License: ${license.name}. ${license.summary}${license.url ? ` ${license.url}` : ""}`,
		creditLine,
		"",
		`Listen: ${candidate.listen_url}`,
		"Files:",
		...(files.length
			? files.map((file) => `- ${describeFile(file)}: ${file.url}`)
			: ["- none listed"]),
	];

	if (sourcePage) lines.push(`Source page: ${sourcePage}`);
	if (creatorPage) lines.push(`Creator page: ${creatorPage}`);
	if (specs.length) lines.push(`Audio: ${specs.join(", ")}`);
	if (tags.length) lines.push(`Tags: ${tags.join(", ")}`);
	if (candidate.sensitive)
		lines.push("Note: flagged as sensitive or mature content by Openverse.");

	return {
		text: lines.join("\n"),
		structured: {
			...candidate,
			tags,
			genres,
			album,
			// null when too long to show; the text says where to find it.
			attribution: credit,
			files: files.map((file) => ({
				format: file.format,
				url: file.url,
				kind: file.kind,
				requires_login: file.requiresLogin,
			})),
			source_page_url: sourcePage,
			creator_url: creatorPage,
			sample_rate: audio.sample_rate,
			bit_rate: audio.bit_rate,
			filesize: audio.filesize,
		},
	};
}

export function renderRelated(
	source: Audio,
	results: Audio[],
	scanned: number,
	filters: SearchFilters,
	origin: string,
) {
	const candidates = results.map((audio) =>
		toCandidate(audio, origin, filters.fileType),
	);
	const lines = [
		`Related to "${clip(displayTitle(source), MAX_TITLE)}" by shared metadata (tags, title, creator), not by sound${describeFilters(filters)}: ${candidates.length} of ${scanned} passed.`,
	];

	if (candidates.length) {
		lines.push("");
		results.forEach((_, index) => {
			lines.push(candidateRow(results, candidates, index, filters.fileType));
		});
	} else {
		lines.push(
			"None passed the filters. Use search_audio with keywords from the track instead.",
		);
	}

	return {
		text: lines.join("\n"),
		structured: {
			related_to: source.id,
			scanned,
			filters,
			results: candidates,
		},
	};
}
