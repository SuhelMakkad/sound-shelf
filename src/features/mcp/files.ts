/**
 * Which files a track offers and how they can be fetched. Providers differ:
 *
 * - Freesound: Openverse's `url` is an MP3 preview anyone can fetch. The
 *   original (WAV, FLAC, ...) is listed in `alt_files` and needs a Freesound
 *   login, so it is reported with its landing page and `requiresLogin`.
 * - Jamendo and Wikimedia Commons: `url` is the file itself.
 */

import type { Audio } from "#/lib/openverse";

export const FILE_TYPES = ["mp3", "wav", "ogg", "flac", "aiff"] as const;

export type FileType = (typeof FILE_TYPES)[number];

/** Openverse `extension` values per file type. Jamendo labels MP3 `mp32`. */
export const FILE_TYPE_EXTENSIONS: Record<FileType, string[]> = {
	mp3: ["mp3", "mp32"],
	wav: ["wav"],
	ogg: ["ogg", "oga", "ogx"],
	flac: ["flac"],
	aiff: ["aiff", "aif"],
};

/**
 * Provider data is passed to agents, so it is bounded. No real file needs a
 * longer link, and Openverse lists only a few alternate files.
 */
const MAX_URL_LENGTH = 2048;
const MAX_FILES = 8;

/** The link itself, or null when it is missing or implausibly long. */
export function boundedUrl(url: string | null | undefined) {
	return url && url.length <= MAX_URL_LENGTH ? url : null;
}

const FORMAT_ALIASES: Record<string, string> = {
	mp32: "mp3",
	oga: "ogg",
	ogx: "ogg",
	aif: "aiff",
};

export interface AudioFile {
	/** Normalised format, e.g. "mp3" for Jamendo's "mp32". */
	format: string;
	url: string;
	kind: "preview" | "original";
	requiresLogin: boolean;
}

export function normalizeFormat(filetype: string | null | undefined) {
	const format = filetype?.trim().toLowerCase() ?? "";

	return Object.hasOwn(FORMAT_ALIASES, format)
		? FORMAT_ALIASES[format]
		: format;
}

/** A short format code such as "mp3", or "unknown". */
function fileFormat(filetype: string | null | undefined) {
	const format = normalizeFormat(filetype);

	return /^[a-z0-9+]{1,8}$/.test(format) ? format : "unknown";
}

function isFreesound(audio: Pick<Audio, "source" | "provider">) {
	return audio.source === "freesound" || audio.provider === "freesound";
}

/** Every file the track offers, directly downloadable ones first. */
export function audioFiles(
	audio: Pick<
		Audio,
		| "url"
		| "filetype"
		| "alt_files"
		| "source"
		| "provider"
		| "foreign_landing_url"
	>,
): AudioFile[] {
	const files: AudioFile[] = [];
	const freesound = isFreesound(audio);
	const url = boundedUrl(audio.url);
	const landingPage = boundedUrl(audio.foreign_landing_url);

	if (url) {
		files.push({
			format: fileFormat(audio.filetype),
			url,
			kind: freesound ? "preview" : "original",
			requiresLogin: false,
		});
	}

	for (const alt of audio.alt_files ?? []) {
		const altUrl = boundedUrl(alt.url);
		if (!altUrl) continue;

		files.push(
			freesound
				? {
						format: fileFormat(alt.filetype),
						// The API download link needs OAuth; people download from
						// the sound's page once signed in.
						url: landingPage ?? altUrl,
						kind: "original",
						requiresLogin: true,
					}
				: {
						format: fileFormat(alt.filetype),
						url: altUrl,
						kind: "original",
						requiresLogin: false,
					},
		);
	}

	return files.slice(0, MAX_FILES);
}

/** The best file to fetch without signing in, optionally in one format. */
export function directFile(files: AudioFile[], fileType?: FileType) {
	const direct = files.filter(
		(file) => !file.requiresLogin && (!fileType || file.format === fileType),
	);

	return direct.find((file) => file.kind === "original") ?? direct[0];
}

export function hasFileType(files: AudioFile[], fileType: FileType) {
	return files.some((file) => file.format === fileType);
}
