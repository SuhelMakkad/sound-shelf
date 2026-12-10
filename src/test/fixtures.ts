import type { Audio } from "#/lib/openverse";

/** A complete, playable Openverse audio record for tests. */
export function makeTrack(overrides: Partial<Audio> = {}): Audio {
	const id = overrides.id ?? "track-1";

	return {
		id,
		title: `Track ${id}`,
		indexed_on: "2024-01-01T00:00:00Z",
		foreign_landing_url: `https://example.org/${id}`,
		url: `https://cdn.example.org/${id}.mp3`,
		creator: "Someone",
		creator_url: null,
		license: "by",
		license_version: "4.0",
		license_url: "https://creativecommons.org/licenses/by/4.0/",
		provider: "jamendo",
		source: "jamendo",
		category: "music",
		genres: null,
		filesize: null,
		filetype: "mp3",
		tags: null,
		alt_files: null,
		attribution: null,
		fields_matched: null,
		mature: false,
		audio_set: null,
		duration: 120_000,
		bit_rate: null,
		sample_rate: null,
		thumbnail: null,
		detail_url: `https://api.openverse.org/v1/audio/${id}/`,
		related_url: `https://api.openverse.org/v1/audio/${id}/related/`,
		waveform: `https://api.openverse.org/v1/audio/${id}/waveform/`,
		...overrides,
	};
}
