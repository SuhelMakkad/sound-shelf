import { afterEach, describe, expect, it, vi } from "vitest";
import {
	clipDescription,
	INDEX_ROBOTS,
	NOINDEX_ROBOTS,
	pageHead,
	SHELL_SEO_ATTRIBUTE,
	SITE_URL,
	SOCIAL_IMAGE,
	shellSeoMeta,
	siteHeadMeta,
} from "#/lib/seo";

type Tag = Record<string, unknown>;

function metaValue(meta: Tag[], key: string) {
	return meta
		.filter((tag) => tag.name === key || tag.property === key)
		.map((tag) => tag.content);
}

afterEach(() => vi.unstubAllGlobals());

describe("pageHead", () => {
	const page = {
		title: "Rain · Sound Shelf",
		description: "Rain sounds.",
		path: "/audio/abc",
	};

	it("names the page's production address as canonical and og:url", () => {
		const { meta, links } = pageHead(page);
		const url = `${SITE_URL}/audio/abc`;

		expect(links).toEqual([{ rel: "canonical", href: url }]);
		expect(metaValue(meta as Tag[], "og:url")).toEqual([url]);
		expect(metaValue(meta as Tag[], "robots")).toEqual([INDEX_ROBOTS]);
	});

	it("keeps a noindex page out of results without a canonical", () => {
		const { meta, links } = pageHead({ ...page, index: "noindex" });

		expect(links).toEqual([]);
		expect(metaValue(meta as Tag[], "robots")).toEqual([NOINDEX_ROBOTS]);
	});

	it("writes one title, for analytics and the router alike", () => {
		const { meta } = pageHead(page);

		expect((meta as Tag[]).filter((tag) => "title" in tag)).toEqual([
			{ title: page.title },
		]);
	});

	it("gives the site card its size, and other images none", () => {
		const card = pageHead(page).meta as Tag[];
		const artwork = pageHead({
			...page,
			image: { url: "https://example.org/a.jpg", alt: "Art" },
		}).meta as Tag[];

		expect(metaValue(card, "og:image")).toEqual([SOCIAL_IMAGE.url]);
		expect(metaValue(card, "og:image:width")).toEqual(["1200"]);
		expect(metaValue(artwork, "og:image")).toEqual([
			"https://example.org/a.jpg",
		]);
		expect(metaValue(artwork, "twitter:image")).toEqual([
			"https://example.org/a.jpg",
		]);
		expect(metaValue(artwork, "og:image:width")).toEqual([]);
	});

	it("writes each structured data object as JSON-LD", () => {
		const data = { "@type": "AudioObject", name: "</script><b>" };
		const { meta } = pageHead({ ...page, jsonLd: [data] });

		expect(meta).toContainEqual({ "script:ld+json": data });
	});

	it("renders nothing on the server, where only the shared shell is built", () => {
		vi.stubGlobal("window", undefined);

		expect(pageHead(page)).toEqual({ meta: [], links: [] });
	});
});

describe("site tags", () => {
	it("marks every tag a page replaces, so the browser can drop it", () => {
		for (const tag of shellSeoMeta() as Tag[]) {
			expect(tag).toHaveProperty(SHELL_SEO_ATTRIBUTE, "");
		}

		expect(metaValue(shellSeoMeta() as Tag[], "description")).toHaveLength(1);
		expect(metaValue(shellSeoMeta() as Tag[], "og:image")).toEqual([
			SOCIAL_IMAGE.url,
		]);
	});

	it("never names one page in the tags every page shares", () => {
		const all = [...siteHeadMeta(), ...shellSeoMeta()] as Tag[];

		expect(metaValue(all, "og:url")).toEqual([]);
		expect(metaValue(all, "robots").join()).not.toMatch(/noindex/);
	});

	it("keeps shared tags identical everywhere: no description or card", () => {
		const shared = siteHeadMeta() as Tag[];

		for (const key of ["description", "og:title", "og:image", "twitter:card"]) {
			expect(metaValue(shared, key)).toEqual([]);
		}
	});
});

describe("clipDescription", () => {
	it("leaves short text alone, collapsing whitespace", () => {
		expect(clipDescription("  A  short\n text. ")).toBe("A short text.");
	});

	it("cuts long text on a word, with an ellipsis", () => {
		const text = `${"word ".repeat(50)}end`;
		const clipped = clipDescription(text);

		expect(clipped.length).toBeLessThanOrEqual(160);
		expect(clipped).toMatch(/word…$/);
	});
});
