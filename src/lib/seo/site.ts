/**
 * Who the site is, for search engines, AI answer engines and link previews.
 * Absolute URLs always use the production origin, so a preview or local
 * build never claims to be the canonical copy of a page.
 */

export const SITE_NAME = "Sound Shelf";

export const SITE_URL = "https://soundshelf.hostleaf.cloud";

export const SITE_TITLE = "Sound Shelf · Free music, sounds and recordings";

export const SITE_DESCRIPTION =
	"Search and listen to millions of free, openly licensed songs, sound effects and recordings from Jamendo, Freesound and Wikimedia Commons. No sign-up.";

/** The 1200×630 card in public/, for Open Graph and X. */
export const SOCIAL_IMAGE = {
	url: `${SITE_URL}/og-image.jpg`,
	type: "image/jpeg",
	width: 1200,
	height: 630,
	alt: "Sound Shelf: find a sound, press play. Millions of free songs, sound effects and recordings you can reuse.",
} as const;

/** The production URL of a path such as "/audio/123" or "/search?q=rain". */
export function absoluteUrl(path: string) {
	return new URL(path, SITE_URL).href;
}

/**
 * Marks the shell's site-wide tags that pages replace (description, social
 * card, robots). Crawlers that do not run JavaScript read them; in the
 * browser, SHELL_SCRIPT (app/shell-markers.ts) removes them before React
 * hydrates, so a page's own tags never sit beside stale copies.
 */
export const SHELL_SEO_ATTRIBUTE = "data-shell-seo";
