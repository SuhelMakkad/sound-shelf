import { describe, expect, it } from "vitest";
import {
	findShellHeadProblem,
	findShellProblem,
	SHELL_ROUTES,
	shellLocalFiles,
} from "../shell-check";

function shellWith(routes: readonly string[]) {
	const skeletons = routes
		.map((route) => `<div data-shell-skeleton="${route}"></div>`)
		.join("");

	return `<!DOCTYPE html><html><body><main id="main">${skeletons}</main></body></html>`;
}

describe("findShellProblem", () => {
	it("accepts a shell with every page's skeleton", () => {
		expect(findShellProblem(shellWith(SHELL_ROUTES))).toBeNull();
	});

	it("rejects a shell that rendered a page instead", () => {
		const page =
			'<!DOCTYPE html><html><body><main id="main"><h1>Find a sound. Press play.</h1></main></body></html>';

		expect(findShellProblem(page)).toMatch(
			"lacks the skeletons for discover, search, track, library",
		);
	});

	it("names a single missing skeleton", () => {
		const html = shellWith(SHELL_ROUTES.filter((route) => route !== "track"));

		expect(findShellProblem(html)).toMatch("lacks the skeletons for track.");
	});
});

const SITE = "https://soundshelf.hostleaf.cloud";

const GOOD_HEAD = [
	'<meta property="og:site_name" content="Sound Shelf"/>',
	'<meta name="description" content="Free sounds." data-shell-seo=""/>',
	'<meta name="robots" content="max-image-preview:large" data-shell-seo=""/>',
	`<meta property="og:image" content="${SITE}/og-image.jpg" data-shell-seo=""/>`,
	'<meta name="twitter:card" content="summary_large_image" data-shell-seo=""/>',
	'<link rel="icon" href="/favicon.svg" type="image/svg+xml"/>',
	'<link rel="manifest" href="/site.webmanifest"/>',
	'<link rel="stylesheet" href="/assets/styles-abc.css"/>',
	'<link rel="preconnect" href="https://fonts.googleapis.com"/>',
	'<script type="application/ld+json">{"@type":"WebSite","name":"Sound Shelf \\u003c3"}</script>',
];

function headWith(...tags: string[]) {
	return `<!DOCTYPE html><html><head>${tags.join("")}</head><body><a href="/elsewhere">x</a></body></html>`;
}

describe("findShellHeadProblem", () => {
	it("accepts a head that only describes the site", () => {
		expect(findShellHeadProblem(headWith(...GOOD_HEAD))).toBeNull();
	});

	it.each([
		[`<link rel="canonical" href="${SITE}/"/>`, "canonical URL"],
		[`<meta property="og:url" content="${SITE}/"/>`, "og:url"],
		['<meta name="robots" content="noindex" data-shell-seo=""/>', "noindex"],
		[
			'<meta name="robots" content="none" data-shell-seo=""/>',
			"search results",
		],
		[
			'<meta name="Robots" content="NoIndex" data-shell-seo=""/>',
			"search results",
		],
		['<meta name="robots" content="nofollow" data-shell-seo=""/>', "links"],
		['<meta name="googlebot" content="noindex"/>', "googlebot"],
		['<meta name="bingbot" content="max-snippet:-1, none"/>', "bingbot"],
		['<link rel="icon" href="favicon.ico"/>', "relative address"],
		['<link rel="manifest" href="./site.webmanifest"/>', "relative address"],
		['<meta property="og:title" content="Home"/>', "without data-shell-seo"],
		['<meta name="twitter:title" content="Home"/>', "without data-shell-seo"],
		[
			'<script type="application/ld+json">{"@type":"MusicRecording"}</script>',
			"track's structured data",
		],
		['<script type="application/ld+json">{oops}</script>', "not valid JSON"],
		[
			'<script type="application/ld+json">{"@type":["MusicRecording","CreativeWork"]}</script>',
			"track's structured data",
		],
		[
			'<script type="application/ld+json">{"@graph":[{"@type":"WebPage","mainEntity":{"@type":"AudioObject"}}]}</script>',
			"track's structured data",
		],
	])("rejects %s", (tag, problem) => {
		expect(findShellHeadProblem(headWith(...GOOD_HEAD, tag))).toMatch(problem);
	});

	it.each([
		["description", 1],
		["og:image", 3],
		["twitter:card", 4],
	] as const)("requires the site's %s", (name, index) => {
		const tags = GOOD_HEAD.filter((_, i) => i !== index);

		expect(findShellHeadProblem(headWith(...tags))).toMatch(name);
	});

	it("requires the WebSite structured data", () => {
		const tags = GOOD_HEAD.filter((tag) => !tag.includes("ld+json"));

		expect(findShellHeadProblem(headWith(...tags))).toMatch("WebSite");
	});

	it("finds the WebSite in a graph, and allows other crawler hints", () => {
		const tags = [
			...GOOD_HEAD.filter((tag) => !tag.includes("ld+json")),
			'<script type="application/ld+json">{"@graph":[{"@type":"WebSite"}]}</script>',
			'<meta name="googlebot" content="max-snippet:-1"/>',
		];

		expect(findShellHeadProblem(headWith(...tags))).toBeNull();
	});
});

describe("shellLocalFiles", () => {
	it("lists the site's own files the head links to, not built or remote ones", () => {
		expect(shellLocalFiles(headWith(...GOOD_HEAD), SITE)).toEqual([
			"favicon.svg",
			"og-image.jpg",
			"site.webmanifest",
		]);
	});

	it("decodes the site's addresses, and reads meta text as text", () => {
		const head = headWith(
			'<link rel="apple-touch-icon" href="/icons/touch%20icon.png"/>',
			'<link rel="icon" href="//soundshelf.hostleaf.cloud/favicon.ico"/>',
			'<link rel="icon" href="//cdn.example.org/icon.png"/>',
			'<link rel="icon" href="data:image/png;base64,AAAA"/>',
			'<meta name="application-name" content="Sound Shelf"/>',
			'<meta property="og:image" content="//soundshelf.hostleaf.cloud/card.jpg"/>',
		);

		expect(shellLocalFiles(head, SITE)).toEqual([
			"card.jpg",
			"favicon.ico",
			"icons/touch icon.png",
		]);
	});
});
