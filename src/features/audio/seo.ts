/**
 * A track page's head: a title and description that say what the track is
 * and what its license allows, its artwork as the link preview, and
 * structured data. Tracks Openverse flags as sensitive stay out of search
 * results, as they stay out of its searches by default.
 */
import {
	type Audio,
	displayCreator,
	displaySource,
	displayTitle,
	formatLicense,
	isKnownLicense,
	isSensitive,
	licenseTerms,
	uniqueTagNames,
} from "#/lib/openverse";
import {
	audioMimeType,
	clipDescription,
	type Meta,
	pageHead,
	SOCIAL_IMAGE,
	trackStructuredData,
} from "#/lib/seo";

/** "2-minute", "45-second": a length as people say it. */
function spokenLength(ms: number | null) {
	if (!ms || !Number.isFinite(ms) || ms <= 0) return null;

	const seconds = Math.max(1, Math.round(ms / 1000));
	if (seconds < 60) return `${seconds}-second`;

	return `${Math.round(seconds / 60)}-minute`;
}

function kindOf(track: Audio) {
	if (track.category === "music") {
		const genre = track.genres?.[0]?.trim().toLowerCase();

		return genre ? `${genre} track` : "music track";
	}

	if (track.category === "pronunciation") return "pronunciation";
	if (track.source === "freesound") return "sound";

	return "recording";
}

/** "a"/"an" by sound: "an 8-minute", "an 11-second", "an ambient track". */
function withArticle(phrase: string) {
	return `${/^([aeiou]|8|1[18]-)/i.test(phrase) ? "an" : "a"} ${phrase}`;
}

/**
 * What the license allows, as a sentence: "Licensed CC BY-NC 4.0: free to
 * use with credit, non-commercial only". Every restriction is named, and an
 * unknown license promises nothing beyond its name.
 */
export function licenseSentence(track: Audio) {
	const name = formatLicense(track);
	const code = track.license.toLowerCase();

	if (code === "cc0")
		return "Public domain (CC0): free for any use, no credit needed";
	if (code === "pdm")
		return "Public domain: free for any use, no credit needed";

	// Sampling+ allows sampling and creative remixes, even commercially, but
	// not for advertising, and sharing the whole work only non-commercially.
	if (code === "sampling+")
		return `Licensed ${name}: sample or remix with credit, not for advertising; share the whole work non-commercially only`;

	if (code === "nc-sampling+")
		return `Licensed ${name}: sample, remix or share with credit, non-commercial only`;

	if (!isKnownLicense(code)) return `Licensed ${name}: check it before reuse`;

	const terms = licenseTerms(track);
	const limits = [
		!terms.commercial && "non-commercial only",
		!terms.modification && "no derivatives",
		terms.shareAlike && "share alike",
	].filter(Boolean);

	return [`Licensed ${name}: free to use with credit`, ...limits].join(", ");
}

function byCreator(track: Audio) {
	return track.creator?.trim() ? ` by ${displayCreator(track)}` : "";
}

/** Collapses runs of whitespace, as `clipDescription` does. */
function tidy(text: string) {
	return text.replace(/\s+/g, " ").trim();
}

/**
 * What the track is and what its license allows. Search engines show about
 * DESCRIPTION_LIMIT characters, and a clip must never keep a license's
 * permission while dropping a restriction after it. So the license sentence
 * goes first when the track's name leaves it no room, and when even that
 * would be clipped, the description promises nothing about reuse.
 *
 * Each order is checked by clipping it and finding the whole license
 * sentence where it was put: a title that quotes a license elsewhere in the
 * text must not pass for it.
 */
export function trackDescription(track: Audio) {
	const length = spokenLength(track.duration);
	const kind = length ? `${length} ${kindOf(track)}` : kindOf(track);
	const tags = uniqueTagNames(track, 5);

	const about = tidy(
		`Listen to “${displayTitle(track)}”${byCreator(track)}, ${withArticle(kind)} from ${displaySource(track.source)}.`,
	);
	const license = `${tidy(licenseSentence(track))}.`;
	const tagList = tags.length ? tidy(`Tags: ${tags.join(", ")}.`) : "";

	const join = (...parts: string[]) => parts.filter(Boolean).join(" ");

	// The clip drops a final full stop, so the sentence is matched without it.
	const keepsLicense = (before: string, text: string) =>
		clipDescription(text).startsWith(before + license.slice(0, -1));

	const natural = join(about, license, tagList);
	if (keepsLicense(`${about} `, natural)) return natural;

	const licenseFirst = join(license, about, tagList);
	if (keepsLicense("", licenseFirst)) return licenseFirst;

	return join("Check the license before reuse.", about, tagList);
}

export function trackTitle(track: Audio) {
	return `${displayTitle(track)}${byCreator(track)} · Sound Shelf`;
}

export function trackHead(track: Audio) {
	const description = trackDescription(track);
	const sensitive = isSensitive(track);
	const artwork = sensitive ? null : track.thumbnail;
	const isMusic = track.category === "music";
	const mime = audioMimeType(track.filetype);
	const extraMeta: Meta[] = [];

	if (isMusic && track.duration && track.duration > 0) {
		extraMeta.push({
			property: "music:duration",
			content: String(Math.max(1, Math.round(track.duration / 1000))),
		});
	}

	if (track.url) {
		extraMeta.push({ property: "og:audio", content: track.url });
		if (mime) extraMeta.push({ property: "og:audio:type", content: mime });
	}

	return pageHead({
		title: trackTitle(track),
		description,
		path: `/audio/${track.id}`,
		index: sensitive ? "noindex" : "index",
		type: isMusic ? "music.song" : "website",
		// Artwork is usually square and small: a summary card suits it.
		image: artwork
			? { url: artwork, alt: `Artwork for “${displayTitle(track)}”` }
			: SOCIAL_IMAGE,
		card: artwork ? "summary" : "summary_large_image",
		extraMeta,
		jsonLd: [trackStructuredData(track, description)],
	});
}

/** The parts of a route match the track route's head reads. */
export interface TrackMatch {
	status: "pending" | "success" | "error" | "notFound";
	loaderData?: { track: Audio };
}

/**
 * The track route's head, from its match. Only a loaded track gets the
 * track's tags: a match that failed after its loader ran (a page chunk that
 * would not load) keeps its loader data, so that is not enough. Otherwise
 * there is only a title, and NotFound or RouteError marks the page noindex:
 * a second robots tag here would only repeat it, and a slow load stays
 * indexable.
 *
 * An address that goes on past the track's id (/audio/<id>/more) still
 * renders the track, since the track page has no outlet for the router's
 * not-found page, so it keeps the track's tags and canonical address.
 */
export function trackPageHead(match: TrackMatch) {
	if (match.status === "success" && match.loaderData) {
		return trackHead(match.loaderData.track);
	}

	return { meta: [{ title: "Track · Sound Shelf" }] as Meta[], links: [] };
}
