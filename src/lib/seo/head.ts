/**
 * Builds a route's `head()` tags: title, description, canonical address,
 * robots policy, Open Graph and X cards, and JSON-LD.
 *
 * TanStack Router de-duplicates meta by `name`/`property` with the deepest
 * route winning, so these override the root route's site-wide defaults.
 * Links are only de-duplicated when identical, so two different canonical
 * links would both render: only page routes (never the root, whose tags are
 * in the prerendered shell served at every URL) set one.
 */
import type { JSX } from "react";
import {
	absoluteUrl,
	SHELL_SEO_ATTRIBUTE,
	SITE_DESCRIPTION,
	SITE_NAME,
	SITE_TITLE,
	SOCIAL_IMAGE,
} from "./site";
import { siteStructuredData } from "./structured-data";

/** `index` for pages worth a search result, `noindex` for the rest. */
export type IndexPolicy = "index" | "noindex";

export interface SocialImage {
	url: string;
	alt: string;
	type?: string;
	width?: number;
	height?: number;
}

export interface PageSeo {
	/** The full document title, e.g. "Rain · Sound Shelf". */
	title: string;
	description: string;
	/** Path and query of the canonical address, e.g. "/search?q=rain". */
	path: string;
	index?: IndexPolicy;
	/** Open Graph type; "website" unless set. */
	type?: string;
	/** Defaults to the site's social card. */
	image?: SocialImage;
	/** Large cards suit the site card; small ones suit square artwork. */
	card?: "summary" | "summary_large_image";
	/** Extra meta, e.g. `music:duration`. */
	extraMeta?: Meta[];
	/** Structured data objects, each written as its own JSON-LD script. */
	jsonLd?: object[];
}

/** A route `head()` meta entry, as TanStack Router types it. */
export type Meta = JSX.IntrinsicElements["meta"];

export type Link = JSX.IntrinsicElements["link"];

/**
 * A JSON-LD script. TanStack Router renders `script:ld+json` meta entries
 * as `<script type="application/ld+json">` with the JSON escaped for HTML,
 * but types meta entries as plain `<meta>` props.
 */
export function jsonLdMeta(data: object): Meta {
	return { "script:ld+json": data } as Meta;
}

/**
 * Robots directives for indexable pages: indexing is the default, so this
 * only lifts the limits on snippets and image previews.
 */
export const INDEX_ROBOTS =
	"max-image-preview:large, max-snippet:-1, max-video-preview:-1";

/** Keeps a page out of results while crawlers still follow its links. */
export const NOINDEX_ROBOTS = "noindex, follow";

/** Roughly where search engines cut a description in their results. */
export const DESCRIPTION_LIMIT = 160;

/** Fits a description in DESCRIPTION_LIMIT characters, ending on a word. */
export function clipDescription(text: string, max = DESCRIPTION_LIMIT) {
	const clean = text.replace(/\s+/g, " ").trim();
	if (clean.length <= max) return clean;

	const cut = clean.slice(0, max - 1);
	const lastSpace = cut.lastIndexOf(" ");

	return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.–-]+$/, "")}…`;
}

export function imageMeta(image: SocialImage): Meta[] {
	const meta: Meta[] = [
		{ property: "og:image", content: image.url },
		{ property: "og:image:alt", content: image.alt },
		{ name: "twitter:image", content: image.url },
		{ name: "twitter:image:alt", content: image.alt },
	];

	if (image.type) meta.push({ property: "og:image:type", content: image.type });
	if (image.width)
		meta.push({ property: "og:image:width", content: String(image.width) });
	if (image.height)
		meta.push({ property: "og:image:height", content: String(image.height) });

	return meta;
}

/**
 * A page's head tags, ready to return from a route's `head()`.
 *
 * Only in the browser: the server only prerenders the shell, at "/", and
 * that one file is served at every URL, so a page's canonical link or
 * description there would claim every other page too. The shell carries
 * the site's tags instead (`shellSeoMeta`).
 */
export function pageHead(seo: PageSeo): { meta: Meta[]; links: Link[] } {
	if (typeof window === "undefined") return { meta: [], links: [] };

	const url = absoluteUrl(seo.path);
	const description = clipDescription(seo.description);
	const image = seo.image ?? SOCIAL_IMAGE;
	const indexable = (seo.index ?? "index") === "index";

	const meta: Meta[] = [
		{ title: seo.title },
		{ name: "description", content: description },
		{ name: "robots", content: indexable ? INDEX_ROBOTS : NOINDEX_ROBOTS },
		{ property: "og:type", content: seo.type ?? "website" },
		{ property: "og:title", content: seo.title },
		{ property: "og:description", content: description },
		{ property: "og:url", content: url },
		...imageMeta(image),
		{ name: "twitter:card", content: seo.card ?? "summary_large_image" },
		{ name: "twitter:title", content: seo.title },
		{ name: "twitter:description", content: description },
		...(seo.extraMeta ?? []),
		...(seo.jsonLd ?? []).map(jsonLdMeta),
	];

	// A noindexed page names no canonical: the two signals would conflict.
	const links: Link[] = indexable ? [{ rel: "canonical", href: url }] : [];

	return { meta, links };
}

/**
 * The root route's tags that are the same on every page, so the shell and
 * the browser render them alike: the site's title, name and structured
 * data. Pages override the title.
 */
export function siteHeadMeta(): Meta[] {
	return [
		{ title: SITE_TITLE },
		{ name: "application-name", content: SITE_NAME },
		{ name: "apple-mobile-web-app-title", content: SITE_NAME },
		{ property: "og:site_name", content: SITE_NAME },
		{ property: "og:locale", content: "en_US" },
		jsonLdMeta(siteStructuredData()),
	];
}

/**
 * The site's description and social card, for the prerendered shell only
 * (see SHELL_SEO_ATTRIBUTE): what link previews and crawlers without
 * JavaScript read at every URL. No canonical, og:url or index policy, since
 * the shell is every page at once.
 */
export function shellSeoMeta(): Meta[] {
	const tags: Meta[] = [
		{ name: "description", content: SITE_DESCRIPTION },
		{ name: "robots", content: INDEX_ROBOTS },
		{ property: "og:type", content: "website" },
		{ property: "og:title", content: SITE_TITLE },
		{ property: "og:description", content: SITE_DESCRIPTION },
		...imageMeta(SOCIAL_IMAGE),
		{ name: "twitter:card", content: "summary_large_image" },
		{ name: "twitter:title", content: SITE_TITLE },
		{ name: "twitter:description", content: SITE_DESCRIPTION },
	];

	return tags.map((tag) => ({ ...tag, [SHELL_SEO_ATTRIBUTE]: "" }) as Meta);
}

export function siteHeadLinks(): Link[] {
	return [
		{ rel: "icon", href: "/favicon.ico", sizes: "32x32" },
		{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
		{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
		{ rel: "manifest", href: "/site.webmanifest" },
	];
}
