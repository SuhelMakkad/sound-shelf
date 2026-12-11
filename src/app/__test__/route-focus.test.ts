import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	createRouteFocus,
	focusPage,
	ROUTE_FOCUS_ATTRIBUTE,
} from "../route-focus";

let main: HTMLElement;

/** Replaces the page inside main, as a navigation does. */
function showPage(html: string) {
	main.innerHTML = html;
}

function heading() {
	const element = main.querySelector("h1");
	if (!element) throw new Error("The page has no heading");

	return element;
}

beforeEach(() => {
	document.body.innerHTML = `
		<header>
			<a href="/library" id="nav-link">Library</a>
			<input type="search" id="header-search" />
		</header>
		<main id="main"></main>
		<footer><button id="player">Play</button></footer>
	`;
	main = document.getElementById("main") as HTMLElement;
});

afterEach(() => {
	document.body.innerHTML = "";
});

describe("focusPage", () => {
	it("focuses the page's heading without scrolling", () => {
		showPage("<h1>Rain on a tin roof</h1><p>by Someone</p>");
		const focus = vi.spyOn(heading(), "focus");

		focusPage(main);

		expect(document.activeElement).toBe(heading());
		expect(focus).toHaveBeenCalledWith({ preventScroll: true });
		expect(heading().getAttribute("tabindex")).toBe("-1");
		expect(heading().hasAttribute(ROUTE_FOCUS_ATTRIBUTE)).toBe(true);
	});

	it("makes the heading unfocusable again once focus leaves it", () => {
		showPage("<h1>Your library</h1><button>Liked</button>");
		focusPage(main);

		main.querySelector("button")?.focus();

		expect(heading().hasAttribute("tabindex")).toBe(false);
		expect(heading().hasAttribute(ROUTE_FOCUS_ATTRIBUTE)).toBe(false);
	});

	it("keeps a tabindex the heading already had", () => {
		showPage('<h1 tabindex="0">Your library</h1><button>Liked</button>');
		focusPage(main);

		main.querySelector("button")?.focus();

		expect(heading().getAttribute("tabindex")).toBe("0");
	});

	it("focuses main when the page has no heading", () => {
		showPage("<p>Not found</p>");

		focusPage(main);

		expect(document.activeElement).toBe(main);
		expect(main.getAttribute("tabindex")).toBe("-1");
	});

	it("falls back to main when the heading can't take focus", () => {
		showPage("<h1>Hidden</h1>");
		heading().focus = () => {};

		focusPage(main);

		expect(document.activeElement).toBe(main);
		expect(heading().hasAttribute("tabindex")).toBe(false);
	});
});

describe("createRouteFocus", () => {
	let update: (path: string, ready: boolean) => void;

	beforeEach(() => {
		update = createRouteFocus(() => document.getElementById("main"));

		// The first page: the shell's skeleton, then the page itself.
		showPage("<div>Loading…</div>");
		update("/", false);
		showPage('<h1>Find a sound</h1><a href="/audio/1" id="track">Rain</a>');
		update("/", true);
	});

	it("leaves focus alone on the first page", () => {
		expect(document.activeElement).toBe(document.body);
		expect(heading().hasAttribute("tabindex")).toBe(false);
	});

	it("moves focus to the new page's heading once it renders", () => {
		document.getElementById("track")?.focus();

		showPage("<div>Loading…</div>");
		update("/audio/1", false);
		expect(document.activeElement).not.toBe(main);

		showPage("<h1>Rain on a tin roof</h1>");
		update("/audio/1", true);
		expect(document.activeElement).toBe(heading());
	});

	it("moves focus when the page renders without a skeleton", () => {
		document.getElementById("track")?.focus();

		showPage("<h1>Rain on a tin roof</h1>");
		update("/audio/1", true);

		expect(document.activeElement).toBe(heading());
	});

	it("keeps focus where it is on search-only changes", () => {
		const link = document.getElementById("track");
		link?.focus();

		update("/", true);

		expect(document.activeElement).toBe(link);
	});

	it("moves focus from a link that stays on screen", () => {
		const navLink = document.getElementById("nav-link");
		navLink?.focus();

		showPage("<h1>Your library</h1>");
		update("/library", true);

		expect(document.activeElement).toBe(heading());
	});

	it("keeps focus in a text field the user may be typing in", () => {
		const search = document.getElementById("header-search");
		search?.focus();

		showPage("<div>Loading…</div>");
		update("/search", false);
		showPage("<h1>Results for “rain”</h1>");
		update("/search", true);

		expect(document.activeElement).toBe(search);
	});

	it("leaves focus the user moved while the page loaded", () => {
		document.getElementById("track")?.focus();
		showPage("<div>Loading…</div>");
		update("/audio/1", false);

		const player = document.getElementById("player");
		player?.focus();

		showPage("<h1>Rain on a tin roof</h1>");
		update("/audio/1", true);

		expect(document.activeElement).toBe(player);
	});

	it("leaves focus the new page gave itself", () => {
		document.getElementById("track")?.focus();

		showPage('<h1>Ask</h1><button id="connect">Connect</button>');
		const connect = document.getElementById("connect");
		connect?.focus();
		update("/ai", true);

		expect(document.activeElement).toBe(connect);
	});

	it("moves on from main when the last page had no heading", () => {
		showPage("<p>Not found</p>");
		update("/missing", true);
		expect(document.activeElement).toBe(main);

		showPage("<h1>Your library</h1>");
		update("/library", true);

		expect(document.activeElement).toBe(heading());
	});

	it("does nothing for a navigation that returns before it lands", () => {
		const navLink = document.getElementById("nav-link");
		navLink?.focus();

		update("/library", false);
		update("/", true);

		expect(document.activeElement).toBe(navLink);
	});
});
