/**
 * schema.org structured data (JSON-LD). Values come only from what the
 * catalogue states: missing fields are left out rather than guessed, and
 * nothing here promises a rich result; it tells search and answer engines
 * what a page is about.
 */
import {
	type Audio,
	attributionText,
	displaySource,
	displayTitle,
	isSensitive,
	uniqueTagNames,
} from "#/lib/openverse";
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";

/**
 * The site itself, true on every page, so it lives in the root head. Google
 * reads `WebSite` for the site name it shows in results.
 */
export function siteStructuredData() {
	return {
		"@context": "https://schema.org",
		"@type": "WebSite",
		"@id": `${SITE_URL}/#website`,
		name: SITE_NAME,
		url: `${SITE_URL}/`,
		description: SITE_DESCRIPTION,
		inLanguage: "en",
	};
}

/** Openverse file types, aliases included (Jamendo labels MP3 "mp32"). */
const MIME_TYPES: Record<string, string> = {
	mp3: "audio/mpeg",
	mp32: "audio/mpeg",
	ogg: "audio/ogg",
	oga: "audio/ogg",
	ogx: "audio/ogg",
	opus: "audio/ogg",
	wav: "audio/wav",
	flac: "audio/flac",
	m4a: "audio/mp4",
	aac: "audio/aac",
	aif: "audio/aiff",
	aiff: "audio/aiff",
};

/** The MIME type of an Openverse file type, when it is a known one. */
export function audioMimeType(filetype: string | null | undefined) {
	const key = filetype?.trim().toLowerCase();

	return key && Object.hasOwn(MIME_TYPES, key) ? MIME_TYPES[key] : undefined;
}

/** Milliseconds as an ISO 8601 duration in seconds, e.g. 120000 → "PT120S". */
export function isoDuration(ms: number | null | undefined) {
	if (ms == null || !Number.isFinite(ms) || ms <= 0) return undefined;

	return `PT${Math.max(1, Math.round(ms / 1000))}S`;
}

/** Drops empty values, so missing catalogue fields are simply absent. */
function compact(value: Record<string, unknown>) {
	return Object.fromEntries(
		Object.entries(value).filter(
			([, item]) =>
				item != null &&
				item !== "" &&
				!(Array.isArray(item) && item.length === 0),
		),
	);
}

/**
 * A track as schema.org data. Music is a `MusicRecording` encoded by an
 * `AudioObject`; effects, speech and pronunciations are the `AudioObject`
 * alone. Both carry the license, the credit line, the length and the file
 * Openverse links (for Freesound, its MP3 preview), which is what answer
 * engines need when someone asks for audio they may reuse.
 */
export function trackStructuredData(track: Audio, description: string) {
	const url = absoluteUrl(`/audio/${track.id}`);
	const name = displayTitle(track);
	const isMusic = track.category === "music";
	const thumbnail = isSensitive(track) ? null : track.thumbnail;
	const creatorName = track.creator?.trim();

	// Openverse does not say whether a creator is a person or a group;
	// schema.org lets a MusicGroup be a solo musician.
	const creator = creatorName
		? compact({
				"@type": isMusic ? "MusicGroup" : undefined,
				name: creatorName,
				url: track.creator_url,
			})
		: undefined;

	const audio = compact({
		"@type": "AudioObject",
		"@id": isMusic ? `${url}#audio` : `${url}#track`,
		name,
		description,
		url,
		contentUrl: track.url,
		encodingFormat: audioMimeType(track.filetype),
		duration: isoDuration(track.duration),
		thumbnailUrl: thumbnail,
		creator,
		license: track.license_url,
		creditText: attributionText(track),
		keywords: uniqueTagNames(track).join(", "),
		isAccessibleForFree: true,
		sameAs: track.foreign_landing_url,
		provider: track.source
			? { "@type": "Organization", name: displaySource(track.source) }
			: undefined,
	});

	if (!isMusic) return { "@context": "https://schema.org", ...audio };

	return compact({
		"@context": "https://schema.org",
		"@type": "MusicRecording",
		"@id": `${url}#track`,
		name,
		description,
		url,
		duration: isoDuration(track.duration),
		byArtist: creator,
		genre: track.genres,
		inAlbum: track.audio_set?.title
			? { "@type": "MusicAlbum", name: track.audio_set.title }
			: undefined,
		image: thumbnail,
		license: track.license_url,
		keywords: uniqueTagNames(track).join(", "),
		sameAs: track.foreign_landing_url,
		encoding: audio,
	});
}
