import { describe, expect, it } from "vitest";
import {
	audioMimeType,
	isoDuration,
	SITE_URL,
	siteStructuredData,
	trackStructuredData,
} from "#/lib/seo";
import { makeTrack } from "#/test/fixtures";

describe("isoDuration", () => {
	it.each([
		[120_000, "PT120S"],
		[1_499, "PT1S"],
		[400, "PT1S"],
		[3_725_000, "PT3725S"],
	])("writes %i ms as %s", (ms, iso) => {
		expect(isoDuration(ms)).toBe(iso);
	});

	it.each([
		null,
		undefined,
		0,
		-5,
		Number.NaN,
		Number.POSITIVE_INFINITY,
	])("omits %s", (ms) => {
		expect(isoDuration(ms)).toBeUndefined();
	});
});

describe("audioMimeType", () => {
	it.each([
		["mp3", "audio/mpeg"],
		["mp32", "audio/mpeg"],
		["OGG", "audio/ogg"],
		["flac", "audio/flac"],
		["aif", "audio/aiff"],
	])("maps %s to %s", (filetype, mime) => {
		expect(audioMimeType(filetype)).toBe(mime);
	});

	it.each([null, "", "midi", "__proto__"])("leaves %s out", (filetype) => {
		expect(audioMimeType(filetype)).toBeUndefined();
	});
});

describe("siteStructuredData", () => {
	it("names the website, and only that", () => {
		expect(siteStructuredData()).toMatchObject({
			"@type": "WebSite",
			name: "Sound Shelf",
			url: `${SITE_URL}/`,
		});
		expect(siteStructuredData()).not.toHaveProperty("potentialAction");
	});
});

describe("trackStructuredData", () => {
	const url = `${SITE_URL}/audio/song-1`;

	it("describes music as a recording encoded by its audio file", () => {
		const track = makeTrack({
			id: "song-1",
			title: "Morning",
			creator: "The Band",
			creator_url: "https://example.org/band",
			filetype: "mp32",
			genres: ["jazz"],
			audio_set: { title: "Album" } as never,
			thumbnail: "https://example.org/art.jpg",
			tags: [{ name: "calm", accuracy: null }],
		});

		const data = trackStructuredData(track, "About it.");

		expect(data).toMatchObject({
			"@type": "MusicRecording",
			"@id": `${url}#track`,
			url,
			name: "Morning",
			duration: "PT120S",
			byArtist: {
				"@type": "MusicGroup",
				name: "The Band",
				url: "https://example.org/band",
			},
			genre: ["jazz"],
			inAlbum: { "@type": "MusicAlbum", name: "Album" },
			image: "https://example.org/art.jpg",
			license: "https://creativecommons.org/licenses/by/4.0/",
			keywords: "calm",
			encoding: {
				"@type": "AudioObject",
				contentUrl: track.url,
				encodingFormat: "audio/mpeg",
				creditText: expect.stringContaining("Morning"),
			},
		});
	});

	it("describes other audio as an AudioObject, with no guessed creator type", () => {
		const track = makeTrack({
			id: "song-1",
			category: null,
			source: "freesound",
			creator: "recordist",
		});

		const data = trackStructuredData(track, "About it.");

		expect(data["@type"]).toBe("AudioObject");
		expect(data).not.toHaveProperty("byArtist");
		expect(data.creator).toEqual({ name: "recordist" });
		expect(data.provider).toEqual({
			"@type": "Organization",
			name: "Freesound",
		});
	});

	it("leaves out what the catalogue does not say", () => {
		const track = makeTrack({
			id: "song-1",
			category: null,
			creator: "  ",
			url: null,
			duration: null,
			filetype: null,
			license_url: null,
			tags: null,
			foreign_landing_url: null,
		});

		const data = trackStructuredData(track, "About it.");

		for (const key of [
			"creator",
			"contentUrl",
			"duration",
			"encodingFormat",
			"license",
			"keywords",
			"sameAs",
			"thumbnailUrl",
		]) {
			expect(data).not.toHaveProperty(key);
		}
	});

	it("shows no artwork for sensitive tracks", () => {
		const track = makeTrack({
			thumbnail: "https://example.org/art.jpg",
			mature: true,
		});

		const data = trackStructuredData(track, "About it.");

		expect(data).not.toHaveProperty("image");
		expect(data.encoding).not.toHaveProperty("thumbnailUrl");
	});
});
