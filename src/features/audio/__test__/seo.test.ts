import { describe, expect, it } from "vitest";
import {
	licenseSentence,
	trackDescription,
	trackHead,
	trackPageHead,
	trackTitle,
} from "#/features/audio/seo";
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
			"Listen to “Morning” by The Band, a 2-minute jazz track from Jamendo. Licensed CC BY-NC 4.0: free to use with credit, non-commercial only. Tags: calm, piano.",
		);
	});

	it.each([
		[
			{ license: "cc0", license_version: "1.0" },
			"Public domain (CC0): free for any use, no credit needed",
		],
		[{ license: "pdm" }, "Public domain: free for any use, no credit needed"],
		[
			{ license: "by-sa" },
			"Licensed CC BY-SA 4.0: free to use with credit, share alike",
		],
		[
			{ license: "by-nc-nd" },
			"Licensed CC BY-NC-ND 4.0: free to use with credit, non-commercial only, no derivatives",
		],
		[
			{ license: "sampling+", license_version: "1.0" },
			"Licensed Sampling+: sampling and remixes only, with credit, no advertising",
		],
		[
			{ license: "nc-sampling+", license_version: "1.0" },
			"Licensed NC Sampling+: sampling and remixes only, with credit, non-commercial only",
		],
		[{ license: "mystery" }, "Licensed CC MYSTERY 4.0: check it before reuse"],
	])("describes %o", (license, sentence) => {
		expect(trackDescription(makeTrack(license))).toContain(`${sentence}.`);
	});

	it.each([
		"cc0",
		"pdm",
		"by",
		"by-sa",
		"by-nd",
		"by-nc",
		"by-nc-sa",
		"by-nc-nd",
		"sampling+",
		"nc-sampling+",
	])("keeps every %s restriction when a long title is clipped", (license) => {
		const tracks = [
			makeTrack({
				license,
				title: "A gentle ambient piano recording",
				creator: "An Independent Artist",
			}),
			makeTrack({
				license,
				title: "Rain ".repeat(40),
				creator: "X ".repeat(40),
			}),
		];

		for (const track of tracks) {
			const [description] = metaValue(trackHead(track).meta, "description");

			expect(description).toContain(`${licenseSentence(track)}.`);
		}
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

	it("leaves a loading or failed track's robots policy to the error page", () => {
		const track = makeTrack({ id: "abc" });

		expect(trackPageHead(track)).toEqual(trackHead(track));
		expect(trackPageHead(undefined)).toEqual({
			meta: [{ title: "Track · Sound Shelf" }],
			links: [],
		});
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
