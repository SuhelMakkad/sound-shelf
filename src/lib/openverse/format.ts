import { SOURCE_OPTIONS } from "./search-params";
import type { Audio } from "./types";

export function displayTitle(audio: Pick<Audio, "title">) {
	return audio.title?.trim() || "Untitled";
}

export function displayCreator(audio: Pick<Audio, "creator">) {
	return audio.creator?.trim() || "Unknown artist";
}

export function displaySource(source: string | null | undefined) {
	if (!source) return "Unknown source";

	const known = SOURCE_OPTIONS.find((option) => option.value === source);

	return known?.label ?? source.replace(/_/g, " ");
}

/** Formats milliseconds (API durations) as m:ss or h:mm:ss. */
export function formatDurationMs(ms: number | null | undefined) {
	if (ms == null || !Number.isFinite(ms)) return "–:––";

	return formatSeconds(ms / 1000);
}

/** Formats seconds (media element time) as m:ss or h:mm:ss. */
export function formatSeconds(totalSeconds: number) {
	if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";

	const whole = Math.floor(totalSeconds);
	const hours = Math.floor(whole / 3600);
	const minutes = Math.floor((whole % 3600) / 60);
	const seconds = String(whole % 60).padStart(2, "0");

	if (hours > 0)
		return `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`;

	return `${minutes}:${seconds}`;
}

const LICENSE_NAMES: Record<string, string> = {
	cc0: "CC0",
	pdm: "Public Domain",
	"sampling+": "Sampling+",
	"nc-sampling+": "NC Sampling+",
};

export function formatLicense(
	audio: Pick<Audio, "license" | "license_version">,
) {
	const code = audio.license.toLowerCase();
	const named = LICENSE_NAMES[code];
	if (named) return named;

	const version = audio.license_version ? ` ${audio.license_version}` : "";

	return `CC ${code.toUpperCase()}${version}`;
}

/** True when the license lets anyone use the work without attribution. */
export function isPublicDomain(audio: Pick<Audio, "license">) {
	const code = audio.license.toLowerCase();

	return code === "cc0" || code === "pdm";
}

export function allowsCommercialUse(audio: Pick<Audio, "license">) {
	return !audio.license.toLowerCase().includes("nc");
}

export function uniqueTagNames(audio: Pick<Audio, "tags">, limit = 12) {
	const seen = new Set<string>();
	const names: string[] = [];

	for (const tag of audio.tags ?? []) {
		const name = tag.name.trim();
		const key = name.toLowerCase();
		if (!name || seen.has(key)) continue;

		seen.add(key);
		names.push(name);

		if (names.length >= limit) break;
	}

	return names;
}

/**
 * Openverse's sensitivity flags: `mature` comes from the provider,
 * `unstable__sensitivity` from Openverse's own checks and user reports.
 * Search leaves these out by default; direct links and saved tracks can
 * still carry them.
 */
export function isSensitive(
	track: Partial<Pick<Audio, "mature" | "unstable__sensitivity">>,
) {
	return (
		track.mature === true || (track.unstable__sensitivity?.length ?? 0) > 0
	);
}
