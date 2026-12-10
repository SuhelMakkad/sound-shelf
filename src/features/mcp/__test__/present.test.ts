import { describe, expect, it } from "vitest";
import { audioFiles } from "../files";
import {
	formatLength,
	pickFiles,
	renderDetail,
	renderSearch,
} from "../present";
import type { SearchOutcome } from "../search";
import { makeAudio } from "./fake-catalog";

const ORIGIN = "https://shelf.example";

const freesound = (overrides = {}) =>
	makeAudio({
		source: "freesound",
		provider: "freesound",
		filetype: "mp3",
		url: "https://cdn.freesound.org/previews/1-hq.mp3",
		foreign_landing_url: "https://freesound.org/people/a/sounds/1/",
		alt_files: [
			{
				url: "https://freesound.org/apiv2/sounds/1/download/",
				filetype: "wav",
				bit_rate: null,
				filesize: null,
				sample_rate: null,
			},
		],
		...overrides,
	});

function outcome(overrides: Partial<SearchOutcome>): SearchOutcome {
	return {
		query: "rain",
		usedFallback: false,
		filters: {},
		results: [],
		totalMatches: 0,
		scanned: 0,
		continued: false,
		suggestions: [],
		...overrides,
	};
}

describe("audioFiles", () => {
	it("splits Freesound into a direct preview and a login-only original", () => {
		expect(audioFiles(freesound())).toEqual([
			{
				format: "mp3",
				url: "https://cdn.freesound.org/previews/1-hq.mp3",
				kind: "preview",
				requiresLogin: false,
			},
			{
				format: "wav",
				url: "https://freesound.org/people/a/sounds/1/",
				kind: "original",
				requiresLogin: true,
			},
		]);
	});

	it("reads Jamendo's mp32 as a direct MP3 original", () => {
		const [file] = audioFiles(
			makeAudio({ source: "jamendo", filetype: "mp32" }),
		);

		expect(file).toMatchObject({
			format: "mp3",
			kind: "original",
			requiresLogin: false,
		});
	});
});

describe("pickFiles", () => {
	it("offers the requested format even when it needs a login", () => {
		const { offered, extra } = pickFiles(freesound(), "wav");

		expect(offered).toMatchObject({ format: "wav", requiresLogin: true });
		expect(extra).toMatchObject({ format: "mp3", kind: "preview" });
	});

	it("offers a direct file when no format is requested", () => {
		const { offered, extra } = pickFiles(freesound());

		expect(offered).toMatchObject({ format: "mp3", requiresLogin: false });
		expect(extra).toMatchObject({ format: "wav", requiresLogin: true });
	});
});

describe("formatLength", () => {
	it("keeps tenths of a second for short effects", () => {
		expect(formatLength(420)).toBe("0.4s");
		expect(formatLength(125_000)).toBe("2:05");
		expect(formatLength(null)).toBe("–:––");
	});
});

describe("renderSearch", () => {
	it("explains a fallback and lists candidates with listen links", () => {
		const audio = freesound({ title: "Coin", creator: "Ana", license: "cc0" });
		const { text, structured } = renderSearch(
			outcome({
				query: "coin",
				askedQuery: "8-bit coin pickup",
				usedFallback: true,
				results: [audio],
				totalMatches: 240,
				nextCursor: "abc",
			}),
			ORIGIN,
		);

		expect(text).toContain(
			'"8-bit coin pickup" matched nothing, so the fallback "coin" ran: 240+ matches.',
		);
		expect(text).toContain("1. Coin — Ana");
		expect(text).toContain("CC0: no credit needed, commercial OK, edits OK");
		expect(text).toContain(`listen: ${ORIGIN}/audio/${audio.id}`);
		expect(text).toContain('cursor "abc"');
		expect(structured.results[0].download).toEqual({
			format: "mp3",
			url: audio.url,
			requires_login: false,
		});
	});

	it("labels another take with the same title and creator", () => {
		const first = makeAudio({ title: "Door", creator: "Bo" });
		const second = makeAudio({ title: "door", creator: "Bo" });

		const { text } = renderSearch(
			outcome({ results: [first, second], totalMatches: 2 }),
			ORIGIN,
		);

		expect(text).toContain("another take of #1");
	});

	it("points at the filters when nothing matched them", () => {
		const { text } = renderSearch(
			outcome({
				filters: { fileType: "wav", directDownloadOnly: true },
				suggestions: ["coin"],
			}),
			ORIGIN,
		);

		expect(text).toContain("with these filters");
		expect(text).toContain("skips Freesound");
		expect(text).toContain('Try: "coin".');
	});
});

describe("renderDetail", () => {
	it("gives the attribution line and every file", () => {
		const audio = freesound({ title: "Rain", creator: "Ana", license: "by" });

		const { text, structured } = renderDetail(audio, ORIGIN);

		expect(text).toContain(
			'Attribution (required, paste as is): "Rain" by Ana',
		);
		expect(text).toContain(
			"- WAV original (free Freesound login): https://freesound.org/people/a/sounds/1/",
		);
		expect(structured.files).toHaveLength(2);
	});

	it("bounds provider data, and withholds an oversized credit rather than cut it", () => {
		const huge = "x".repeat(100_000);
		const link = `https://provider.example/${huge}`;
		const audio = freesound({
			title: huge,
			creator: huge,
			license: huge,
			source: huge,
			attribution: huge,
			genres: Array.from({ length: 50 }, () => huge),
			audio_set: {
				title: huge,
				foreign_landing_url: null,
				creator: null,
				creator_url: null,
				url: null,
				filesize: null,
				filetype: null,
			},
			foreign_landing_url: link,
			creator_url: link,
			license_url: link,
			url: link,
		});

		const { text, structured } = renderDetail(audio, ORIGIN);

		expect(text.length).toBeLessThan(3_000);
		expect(JSON.stringify(structured).length).toBeLessThan(6_000);
		expect(structured.attribution).toBeNull();
		expect(text).toContain(
			"too long to show here. Copy it from the listen page",
		);
		expect(text).toContain(`${ORIGIN}/audio/${audio.id}`);
	});
});
