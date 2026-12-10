import { describe, expect, it } from "vitest";
import { audioFiles, normalizeFormat } from "../files";
import { makeAudio } from "./fake-catalog";

const altFile = (url: string, filetype: string | null = "wav") => ({
	url,
	filetype,
	bit_rate: null,
	filesize: null,
	sample_rate: null,
});

describe("normalizeFormat", () => {
	it("maps provider aliases and nothing else", () => {
		expect(normalizeFormat("MP32")).toBe("mp3");
		expect(normalizeFormat("oga")).toBe("ogg");
		expect(normalizeFormat("constructor")).toBe("constructor");
		expect(normalizeFormat(null)).toBe("");
	});
});

describe("audioFiles", () => {
	it("drops implausible links and formats, and caps the list", () => {
		const huge = `https://files.example/${"x".repeat(3000)}`;
		const audio = makeAudio({
			source: "wikimedia_audio",
			filetype: "ogg",
			url: huge,
			alt_files: [
				altFile(huge),
				altFile("https://files.example/a.weird", "x".repeat(40)),
				...Array.from({ length: 20 }, (_, index) =>
					altFile(`https://files.example/${index}.wav`),
				),
			],
		});

		const files = audioFiles(audio);

		expect(files).toHaveLength(8);
		expect(files.every((file) => file.url.length < 100)).toBe(true);
		expect(files[0]).toMatchObject({
			url: "https://files.example/a.weird",
			format: "unknown",
		});
	});
});
