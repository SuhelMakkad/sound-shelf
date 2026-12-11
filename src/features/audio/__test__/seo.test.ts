import { describe, expect, it } from "vitest";
import { trackDescription, trackHead, trackTitle } from "#/features/audio/seo";
import { SITE_URL, SOCIAL_IMAGE } from "#/lib/seo";
import { makeTrack } from "#/test/fixtures";

type Tag = Record<string, unknown>;

function metaValue(meta: unknown[], key: string) {
	return (meta as Tag[])
		.filter((tag) => tag.name === key || tag.property === key)
		.map((tag) => tag.content);
}

describe("trackDescription", () => {
	it("says what the track is and what its license allows", () => {
		const track = makeTrack({
			title: "Morning",
			creator: "The Band",
			genres: ["Jazz"],
			license: "by-nc",
			license_version: "4.0",
			tags: [
				{ name: "calm", accuracy: null },
				{ name: "piano", accuracy: null },
			],
		});

		expect(trackDescription(track)).toBe(
			"Listen to “Morning” by The Band, a 2-minute jazz track from Jamendo, licensed CC BY-NC 4.0: free to use with credit, non-commercial only. Tags: calm, piano.",
		);
	});

	it.each([
		[
			{ license: "cc0", license_version: "1.0" },
			"CC0, public domain: free for any use",
		],
		[
			{ license: "by-sa" },
			"licensed CC BY-SA 4.0: free to use with credit, share alike",
		],
		[
			{ license: "by-nc-nd" },
			"licensed CC BY-NC-ND 4.0: free to use with credit, non-commercial only, no modifications",
		],
		[
			{ license: "sampling+", license_version: "1.0" },
			"licensed Sampling+: for sampling and remixes, with credit",
		],
		[{ license: "mystery" }, "licensed CC MYSTERY 4.0: check it before reuse"],
	])("describes %o", (license, phrase) => {
		expect(trackDescription(makeTrack(license))).toContain(`, ${phrase}.`);
	});

	it("names sounds, recordings and pronunciations by what they are", () => {
		const sound = makeTrack({
			category: null,
			source: "freesound",
			duration: 8_000,
		});
		const recording = makeTrack({ category: null, source: "wikimedia_audio" });
		const word = makeTrack({ category: "pronunciation", duration: null });

		expect(trackDescription(sound)).toContain(
			"an 8-second sound from Freesound",
		);
		expect(trackDescription(recording)).toContain(
			"a 2-minute recording from Wikimedia Commons",
		);
		expect(trackDescription(word)).toContain("a pronunciation from Jamendo");
	});

	it("credits no one when the creator is unknown", () => {
		const track = makeTrack({ title: "Wind", creator: null });

		expect(trackDescription(track)).toMatch(/^Listen to “Wind”, a /);
		expect(trackTitle(track)).toBe("Wind · Sound Shelf");
	});
});

describe("trackHead", () => {
	it("makes a track page indexable at its canonical address", () => {
		const { meta, links } = trackHead(makeTrack({ id: "abc" }));

		expect(links).toEqual([
			{ rel: "canonical", href: `${SITE_URL}/audio/abc` },
		]);
		expect(metaValue(meta, "robots").join()).not.toMatch(/noindex/);
		expect(metaValue(meta, "og:type")).toEqual(["music.song"]);
		expect(metaValue(meta, "music:duration")).toEqual(["120"]);
		expect(metaValue(meta, "og:audio:type")).toEqual(["audio/mpeg"]);
	});

	it("shows artwork in a summary card, or the site card without it", () => {
		const art = trackHead(
			makeTrack({ thumbnail: "https://example.org/a.jpg" }),
		);
		const plain = trackHead(makeTrack({ thumbnail: null }));

		expect(metaValue(art.meta, "og:image")).toEqual([
			"https://example.org/a.jpg",
		]);
		expect(metaValue(art.meta, "twitter:card")).toEqual(["summary"]);
		expect(metaValue(plain.meta, "og:image")).toEqual([SOCIAL_IMAGE.url]);
		expect(metaValue(plain.meta, "twitter:card")).toEqual([
			"summary_large_image",
		]);
	});

	it("does not call effects songs", () => {
		const { meta } = trackHead(
			makeTrack({ category: null, source: "freesound" }),
		);

		expect(metaValue(meta, "og:type")).toEqual(["website"]);
		expect(metaValue(meta, "music:duration")).toEqual([]);
	});

	it("keeps sensitive tracks and their artwork out of results", () => {
		const { meta, links } = trackHead(
			makeTrack({ mature: true, thumbnail: "https://example.org/a.jpg" }),
		);

		expect(links).toEqual([]);
		expect(metaValue(meta, "robots")).toEqual(["noindex, follow"]);
		expect(metaValue(meta, "og:image")).toEqual([SOCIAL_IMAGE.url]);
	});
});
