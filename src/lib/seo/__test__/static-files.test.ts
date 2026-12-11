/**
 * The hand-written files in public/ that crawlers read: they must agree with
 * SITE_URL and the routes' indexing policy.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SITE_URL } from "#/lib/seo";

const PUBLIC = path.resolve(import.meta.dirname, "../../../../public");

function read(file: string) {
	return readFileSync(path.join(PUBLIC, file), "utf8");
}

describe("robots.txt", () => {
	const robots = read("robots.txt");

	it("allows every crawler and blocks nothing", () => {
		expect(robots).toMatch(/^User-agent: \*$/m);
		expect(robots).toMatch(/^Allow: \/$/m);
		expect(robots).not.toMatch(/^Disallow:/im);
	});

	it("points at the production sitemap", () => {
		expect(robots).toMatch(
			new RegExp(`^Sitemap: ${SITE_URL}/sitemap\\.xml$`, "m"),
		);
	});

	it("has a single group, so it merges cleanly with Cloudflare's", () => {
		expect(robots.match(/^User-agent:/gim)).toHaveLength(1);
	});
});

describe("sitemap.xml", () => {
	const sitemap = read("sitemap.xml");
	const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

	it("lists the indexable pages at their production addresses", () => {
		expect(sitemap).toContain(
			'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
		);
		expect(locs).toEqual([`${SITE_URL}/`, `${SITE_URL}/ai`]);
	});
});

describe("_headers", () => {
	const headers = read("_headers");

	/** The headers of each path rule, e.g. { "/search": ["X-Robots-Tag: …"] }. */
	const rules = new Map<string, string[]>();
	let current: string[] = [];

	for (const line of headers.split("\n")) {
		if (!line.trim() || line.startsWith("#")) continue;

		if (/^\S/.test(line)) {
			current = [];
			rules.set(line.trim(), current);
		} else {
			current.push(line.trim());
		}
	}

	it.each([
		"/search",
		"/search/",
		"/library",
		"/library/",
	])("keeps %s out of search results", (rule) => {
		expect(rules.get(rule)).toContain("X-Robots-Tag: noindex, follow");
	});

	it("never applies noindex to indexable pages or every path", () => {
		for (const rule of ["/", "/ai", "/*", "/index.html"]) {
			expect(rules.has(rule)).toBe(false);
		}
	});
});

describe("site.webmanifest", () => {
	const manifest = JSON.parse(read("site.webmanifest"));

	it("names the app and lists icons that exist", () => {
		expect(manifest).toMatchObject({ name: "Sound Shelf", start_url: "/" });

		for (const icon of manifest.icons) {
			expect(existsSync(path.join(PUBLIC, icon.src))).toBe(true);
		}
	});
});
