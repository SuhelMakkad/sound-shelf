import { SHELL_SEO_ATTRIBUTE } from "#/lib/seo/site";

/**
 * The pages whose skeletons the prerendered shell carries, by the name
 * `SHELL_SCRIPT` (shell-markers.ts) tags <html> with.
 */
export const SHELL_ROUTES = ["discover", "search", "track", "library"] as const;

export type ShellRoute = (typeof SHELL_ROUTES)[number];

/**
 * Checks a built index.html. The shell must render the root route alone, so
 * that `RouteSkeleton` fills the page with every page's skeleton: that markup
 * is the same at every URL, which is what lets a deep link hydrate. A shell
 * that rendered a page instead fails to hydrate everywhere else.
 *
 * Returns what is wrong, or null for a good shell.
 */
export function findShellProblem(html: string): string | null {
	const missing = SHELL_ROUTES.filter(
		(route) => !html.includes(`data-shell-skeleton="${route}"`),
	);

	if (missing.length === 0) return null;

	return `The prerendered SPA shell lacks the skeletons for ${missing.join(", ")}. It probably rendered a page instead of the root route alone, so deep links would fail to hydrate.`;
}

/** Every `<tag ...>` opening tag of one kind in the HTML, as raw text. */
function openingTags(html: string, tag: string) {
	return html.match(new RegExp(`<${tag}\\b[^>]*>`, "gi")) ?? [];
}

function attribute(tag: string, name: string) {
	return new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag)?.[1];
}

/** The bodies of the JSON-LD scripts in the HTML. */
function jsonLdBlocks(html: string) {
	const pattern =
		/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;

	return [...html.matchAll(pattern)].map((match) => match[1]);
}

const TRACK_TYPES = new Set(["AudioObject", "MusicRecording"]);

/** Meta the site and its pages share, the same everywhere: never replaced. */
const SHARED_META = new Set(["og:site_name", "og:locale"]);

/** Meta a page replaces: description, robots, and the social card. */
function isPageMeta(meta: string) {
	const key = attribute(meta, "name") ?? attribute(meta, "property") ?? "";

	return (
		!SHARED_META.has(key) &&
		(key === "description" ||
			key === "robots" ||
			key.startsWith("og:") ||
			key.startsWith("twitter:"))
	);
}

/**
 * Checks the shell's head. The same file is served at every URL, so it
 * may only describe the site: a canonical link, `og:url` or `noindex` there
 * would apply to every page. It must still carry the site-wide description,
 * social card and structured data that crawlers without JavaScript read.
 *
 * Returns what is wrong, or null.
 */
export function findShellHeadProblem(html: string): string | null {
	const end = html.search(/<\/head>/i);
	const head = end === -1 ? html : html.slice(0, end);
	const links = openingTags(head, "link");
	const metas = openingTags(head, "meta");

	const metaContent = (key: "name" | "property", value: string) =>
		metas
			.filter((meta) => attribute(meta, key) === value)
			.map((meta) => attribute(meta, "content") ?? "");

	if (links.some((link) => attribute(link, "rel") === "canonical")) {
		return "The prerendered SPA shell names a canonical URL, which every page would inherit. Only page routes may set one.";
	}

	if (metaContent("property", "og:url").length > 0) {
		return "The prerendered SPA shell sets og:url, which every page would inherit. Only page routes may set it.";
	}

	if (metaContent("name", "robots").some((value) => /noindex/i.test(value))) {
		return "The prerendered SPA shell is noindex, which would keep every page out of search results.";
	}

	const unmarked = metas.find(
		(meta) =>
			isPageMeta(meta) &&
			!new RegExp(`\\s${SHELL_SEO_ATTRIBUTE}[\\s=/>]`).test(meta),
	);

	if (unmarked) {
		return `The prerendered SPA shell has ${unmarked} without ${SHELL_SEO_ATTRIBUTE}, so it would stay beside the tag the page sets.`;
	}

	for (const [key, value] of [
		["name", "description"],
		["property", "og:image"],
		["name", "twitter:card"],
	] as const) {
		if (!metaContent(key, value).some(Boolean)) {
			return `The prerendered SPA shell lacks its site-wide ${value} meta tag.`;
		}
	}

	const types: string[] = [];

	for (const block of jsonLdBlocks(head)) {
		try {
			const data = JSON.parse(block);
			types.push(...[data].flat().map((item) => String(item?.["@type"])));
		} catch {
			return "The prerendered SPA shell has a JSON-LD block that is not valid JSON.";
		}
	}

	if (types.some((type) => TRACK_TYPES.has(type))) {
		return "The prerendered SPA shell carries a track's structured data, which every page would inherit.";
	}

	if (!types.includes("WebSite")) {
		return "The prerendered SPA shell lacks the site's WebSite structured data.";
	}

	return null;
}

/**
 * The site's own files the shell's head points at (icons, manifest, social
 * card), as paths under the build's client directory, e.g. "og-image.jpg".
 * Built assets under /assets/ are left to the bundler.
 */
export function shellLocalFiles(html: string, siteUrl: string) {
	const end = html.search(/<\/head>/i);
	const head = end === -1 ? html : html.slice(0, end);
	const files = new Set<string>();

	const urls = [
		...openingTags(head, "link").map((link) => attribute(link, "href")),
		...openingTags(head, "meta").map((meta) => attribute(meta, "content")),
	];

	for (const value of urls) {
		if (!value) continue;

		const path = value.startsWith(`${siteUrl}/`)
			? value.slice(siteUrl.length)
			: value.startsWith("/") && !value.startsWith("//")
				? value
				: null;

		if (path && path !== "/" && !path.startsWith("/assets/")) {
			files.add(path.slice(1).split(/[?#]/)[0]);
		}
	}

	return [...files].sort();
}
