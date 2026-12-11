import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { library, libraryStore } from "#/features/library/store";
import { makeTrack } from "#/test/fixtures";
import {
	HISTORY_ATTRIBUTE,
	SHELL_SCRIPT,
	syncHistoryMarker,
} from "../shell-markers";

const root = document.documentElement;

function runShellScript(path = "/") {
	window.history.replaceState(null, "", path);
	new Function(SHELL_SCRIPT)();
}

function storeLibrary(history: unknown[]) {
	localStorage.setItem(
		"sound-shelf:library",
		JSON.stringify({ version: 1, liked: [makeTrack()], history }),
	);
}

beforeEach(() => {
	localStorage.clear();
	root.removeAttribute("data-shell-route");
	root.removeAttribute(HISTORY_ATTRIBUTE);
	libraryStore.setState(() => ({ liked: [], history: [], hydrated: false }));
});

afterEach(() => window.history.replaceState(null, "", "/"));

describe("shell script", () => {
	it.each([
		["/", "discover"],
		["/search", "search"],
		["/search/", "search"],
		["/audio/abc-123", "track"],
		["/audio/abc-123/", "track"],
		["/library", "library"],
		["/SEARCH", "search"],
		["/Library/", "library"],
		["/AUDIO/abc-123", "track"],
		["/audio", "none"],
		["/audio/a/b", "none"],
		["/nothing", "none"],
	])("tags %s as %s", (path, route) => {
		runShellScript(path);

		expect(root.getAttribute("data-shell-route")).toBe(route);
	});

	it("removes the shell's site tags, leaving the rest of the head", () => {
		document.head.innerHTML = [
			'<meta name="description" content="Site" data-shell-seo="">',
			'<meta property="og:title" content="Site" data-shell-seo="">',
			'<meta property="og:site_name" content="Sound Shelf">',
		].join("");

		runShellScript("/audio/abc");

		expect(
			[...document.head.querySelectorAll("meta")].map((meta) =>
				meta.getAttribute("property"),
			),
		).toEqual(["og:site_name"]);
	});

	it("marks history only when the saved library has some", () => {
		storeLibrary([]);
		runShellScript();
		expect(root.hasAttribute(HISTORY_ATTRIBUTE)).toBe(false);

		storeLibrary([{ track: makeTrack(), playedAt: 1 }]);
		runShellScript();
		expect(root.hasAttribute(HISTORY_ATTRIBUTE)).toBe(true);
	});

	it("is not fooled by the marker text inside a track title", () => {
		const liked = makeTrack({ title: '"history":[{' });

		localStorage.setItem(
			"sound-shelf:library",
			JSON.stringify({ version: 1, liked: [liked], history: [] }),
		);
		runShellScript();

		expect(root.hasAttribute(HISTORY_ATTRIBUTE)).toBe(false);
	});

	it("still tags the route when storage is denied", () => {
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
			throw new DOMException("Denied", "SecurityError");
		});

		runShellScript("/library");

		expect(root.getAttribute("data-shell-route")).toBe("library");
		expect(root.hasAttribute(HISTORY_ATTRIBUTE)).toBe(false);
	});
});

describe("history marker", () => {
	it("keeps the script's answer until the library has loaded", () => {
		root.setAttribute(HISTORY_ATTRIBUTE, "");

		const stop = syncHistoryMarker();
		expect(root.hasAttribute(HISTORY_ATTRIBUTE)).toBe(true);

		stop();
	});

	it("follows the library once it has loaded", () => {
		const stop = syncHistoryMarker();
		libraryStore.setState((state) => ({ ...state, hydrated: true }));
		expect(root.hasAttribute(HISTORY_ATTRIBUTE)).toBe(false);

		library.recordPlay(makeTrack());
		expect(root.hasAttribute(HISTORY_ATTRIBUTE)).toBe(true);

		library.clearHistory();
		expect(root.hasAttribute(HISTORY_ATTRIBUTE)).toBe(false);

		stop();
	});
});
