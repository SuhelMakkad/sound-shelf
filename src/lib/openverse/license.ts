import { displayCreator, displayTitle, formatLicense } from "./format";
import type { Audio } from "./types";

/** What a license lets someone do with the whole work. */
export interface LicenseTerms {
	/** The work may be used in commercial projects. */
	commercial: boolean;
	/** The work may be edited, remixed or adapted. */
	modification: boolean;
	/** The creator must be credited. */
	attribution: boolean;
	/** Adaptations must be shared under the same license. */
	shareAlike: boolean;
}

const PUBLIC_DOMAIN: LicenseTerms = {
	commercial: true,
	modification: true,
	attribution: false,
	shareAlike: false,
};

// Sampling+ only allows creative transformation (sampling, mash-ups) of the
// work, not adaptation in general: syncing it to video does not qualify and
// advertising is excluded. So neither commercial use nor modification of the
// whole work is promised; `describeLicense` spells out the special terms.
const SAMPLING: LicenseTerms = {
	commercial: false,
	modification: false,
	attribution: true,
	shareAlike: false,
};

const TERMS: Record<string, LicenseTerms> = {
	cc0: PUBLIC_DOMAIN,
	pdm: PUBLIC_DOMAIN,
	by: { ...PUBLIC_DOMAIN, attribution: true },
	"by-sa": { ...PUBLIC_DOMAIN, attribution: true, shareAlike: true },
	"by-nd": { ...PUBLIC_DOMAIN, attribution: true, modification: false },
	"by-nc": { ...PUBLIC_DOMAIN, attribution: true, commercial: false },
	"by-nc-sa": {
		...PUBLIC_DOMAIN,
		attribution: true,
		commercial: false,
		shareAlike: true,
	},
	"by-nc-nd": {
		...PUBLIC_DOMAIN,
		attribution: true,
		commercial: false,
		modification: false,
	},
	"sampling+": SAMPLING,
	"nc-sampling+": SAMPLING,
};

// An unknown license grants nothing beyond what we can prove.
const UNKNOWN: LicenseTerms = {
	commercial: false,
	modification: false,
	attribution: true,
	shareAlike: false,
};

/**
 * True for a license code (e.g. "by-nc") with known terms. Own keys only: a
 * code such as "__proto__" must not reach Object.prototype.
 */
export function isKnownLicense(code: string) {
	return Object.hasOwn(TERMS, code);
}

export function licenseTerms(audio: Pick<Audio, "license">): LicenseTerms {
	const code = audio.license.toLowerCase();

	return isKnownLicense(code) ? TERMS[code] : UNKNOWN;
}

/** A one-sentence, plain-language summary of what the license allows. */
export function describeLicense(audio: Pick<Audio, "license">) {
	const code = audio.license.toLowerCase();

	// Nothing is promised for a license we do not recognise.
	if (!isKnownLicense(code))
		return "Check the license before reuse; attribution is required.";

	const terms = TERMS[code];

	if (!terms.attribution)
		return "Public domain: free to use for any purpose, no attribution required.";

	if (code === "nc-sampling+")
		return "Sampling only: may be sampled or creatively transformed into a new work, with attribution, non-commercially; not for advertising or simple syncing to video.";

	if (code === "sampling+")
		return "Sampling only: may be sampled or creatively transformed into a new work, with attribution, including commercially; not for advertising or simple syncing to video, and the whole work may only be shared non-commercially.";

	const parts = ["Free to use with attribution"];
	if (!terms.commercial) parts.push("non-commercial only");
	if (!terms.modification) parts.push("no modifications");
	if (terms.shareAlike) parts.push("share adaptations alike");

	return `${parts.join(", ")}.`;
}

/** Ready-to-paste credit line. Openverse's own text wins when present. */
export function attributionText(
	audio: Pick<
		Audio,
		"attribution" | "title" | "creator" | "license" | "license_version"
	> &
		Partial<Pick<Audio, "license_url">>,
) {
	if (audio.attribution) return audio.attribution;

	const license = formatLicense(audio);
	const url = audio.license_url ? ` (${audio.license_url})` : "";

	return `"${displayTitle(audio)}" by ${displayCreator(audio)} is licensed under ${license}${url}.`;
}
