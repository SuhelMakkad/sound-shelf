import { describe, expect, it } from "vitest";
import { makeTrack } from "#/test/fixtures";
import { formatLicense } from "../format";
import { attributionText, describeLicense, licenseTerms } from "../license";

describe("licenseTerms", () => {
	it("grants nothing to codes named like Object.prototype members", () => {
		for (const license of ["__proto__", "constructor", "toString"]) {
			expect(licenseTerms({ license })).toEqual({
				commercial: false,
				modification: false,
				attribution: true,
				shareAlike: false,
			});
			expect(describeLicense({ license })).toBe(
				"Check the license before reuse; attribution is required.",
			);
		}

		expect(
			formatLicense({ license: "constructor", license_version: null }),
		).toBe("CC CONSTRUCTOR");
	});

	it("allows everything without credit for public-domain works", () => {
		expect(licenseTerms({ license: "cc0" })).toEqual({
			commercial: true,
			modification: true,
			attribution: false,
			shareAlike: false,
		});
		expect(licenseTerms({ license: "PDM" }).attribution).toBe(false);
	});

	it("reads the NC, ND and SA clauses", () => {
		expect(licenseTerms({ license: "by-nc" }).commercial).toBe(false);
		expect(licenseTerms({ license: "by-sa" }).commercial).toBe(true);
		expect(licenseTerms({ license: "by-sa" }).shareAlike).toBe(true);
		expect(licenseTerms({ license: "by-nd" }).modification).toBe(false);
		expect(licenseTerms({ license: "by-nc-nd" })).toMatchObject({
			commercial: false,
			modification: false,
		});
	});

	it("promises no general commercial use or modification for Sampling+", () => {
		for (const license of ["sampling+", "nc-sampling+"]) {
			expect(licenseTerms({ license })).toMatchObject({
				commercial: false,
				modification: false,
				attribution: true,
			});
		}
	});

	it("grants nothing for an unknown license", () => {
		expect(licenseTerms({ license: "mystery" })).toMatchObject({
			commercial: false,
			modification: false,
			attribution: true,
		});
	});
});

describe("describeLicense", () => {
	it("summarises the terms in plain language", () => {
		expect(describeLicense({ license: "cc0" })).toMatch(/^Public domain/);
		expect(describeLicense({ license: "by-nc-sa" })).toBe(
			"Free to use with attribution, non-commercial only, share adaptations alike.",
		);
		expect(describeLicense({ license: "sampling+" })).toMatch(
			/^Sampling only: .* not for advertising or simple syncing to video/,
		);
		expect(describeLicense({ license: "NC-Sampling+" })).toMatch(
			/^Sampling only: .*non-commercially/,
		);
	});

	it("promises nothing for unknown codes, even ones that look familiar", () => {
		for (const license of ["mystery-sampling+", "by-xyz", "__proto__"]) {
			expect(describeLicense({ license })).toBe(
				"Check the license before reuse; attribution is required.",
			);
		}
	});
});

describe("attributionText", () => {
	it("prefers the attribution Openverse provides", () => {
		const track = makeTrack({ attribution: "Credit line from Openverse" });

		expect(attributionText(track)).toBe("Credit line from Openverse");
	});

	it("builds a credit line with the license link", () => {
		const track = makeTrack({ title: "Rain", creator: "Ana" });

		expect(attributionText(track)).toBe(
			'"Rain" by Ana is licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).',
		);
	});
});
