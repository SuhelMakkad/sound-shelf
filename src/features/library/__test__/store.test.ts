import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeTrack } from "#/test/fixtures";
import { library, libraryStore, MAX_LIKED } from "../store";

const STORAGE_KEY = "sound-shelf:library";

function storedLibrary() {
	return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
}

beforeEach(() => {
	localStorage.clear();
	libraryStore.setState(() => ({ liked: [], history: [], hydrated: true }));
});

describe("likes", () => {
	it("toggles a track in and out, newest first", () => {
		const first = makeTrack({ id: "a" });
		const second = makeTrack({ id: "b" });

		expect(library.toggleLike(first)).toBe("liked");
		expect(library.toggleLike(second)).toBe("liked");
		expect(libraryStore.get().liked.map((track) => track.id)).toEqual([
			"b",
			"a",
		]);

		expect(library.toggleLike(first)).toBe("unliked");
		expect(
			storedLibrary().liked.map((track: { id: string }) => track.id),
		).toEqual(["b"]);
	});

	it("reports a like that storage refused, keeping it for this tab", () => {
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new DOMException("Quota exceeded", "QuotaExceededError");
		});

		const track = makeTrack({ id: "a" });

		expect(library.toggleLike(track)).toBe("unsaved");
		expect(libraryStore.get().liked.map((item) => item.id)).toEqual(["a"]);
		expect(library.toggleLike(track)).toBe("unsaved");
		expect(libraryStore.get().liked).toEqual([]);
	});

	it("refuses a like past the limit instead of evicting an older one", () => {
		for (let i = 0; i < MAX_LIKED; i++)
			library.toggleLike(makeTrack({ id: `liked-${i}` }));

		const before = storedLibrary().liked;

		expect(library.toggleLike(makeTrack({ id: "one-too-many" }))).toBe("full");
		expect(libraryStore.get().liked).toHaveLength(MAX_LIKED);
		expect(libraryStore.get().liked.at(-1)?.id).toBe("liked-0");
		expect(storedLibrary().liked).toEqual(before);
	});

	it("still allows unliking when full", () => {
		for (let i = 0; i < MAX_LIKED; i++)
			library.toggleLike(makeTrack({ id: `liked-${i}` }));

		expect(library.toggleLike(makeTrack({ id: "liked-3" }))).toBe("unliked");
		expect(libraryStore.get().liked).toHaveLength(MAX_LIKED - 1);
	});
});

describe("history", () => {
	it("reports a history clear that storage refused", () => {
		library.recordPlay(makeTrack({ id: "a" }));
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new DOMException("Quota exceeded", "QuotaExceededError");
		});

		expect(library.clearHistory()).toBe(false);
		expect(libraryStore.get().history).toEqual([]);
		expect(storedLibrary().history).toHaveLength(1);
	});
});

describe("several tabs", () => {
	/** A second copy of the store: another tab sharing this storage. */
	async function openTab() {
		vi.resetModules();

		const tab = await import("../store");
		const close = tab.library.hydrate();

		return { ...tab, close };
	}

	const ids = (tracks: { id: string }[]) => tracks.map((track) => track.id);

	it("does not undo a like saved by a tab it has not heard from yet", async () => {
		const tabA = await openTab();
		const tabB = await openTab();

		expect(tabA.library.toggleLike(makeTrack({ id: "a" }))).toBe("liked");

		// Tab B has not received tab A's storage event yet.
		tabB.library.recordPlay(makeTrack({ id: "b" }));

		expect(ids(storedLibrary().liked)).toEqual(["a"]);
		expect(
			storedLibrary().history.map(
				(entry: { track: { id: string } }) => entry.track.id,
			),
		).toEqual(["b"]);
		expect(ids(tabB.libraryStore.get().liked)).toEqual(["a"]);

		tabA.close();
		tabB.close();
	});

	it("does not duplicate a like the other tab already saved", async () => {
		const tabA = await openTab();
		const tabB = await openTab();
		const track = makeTrack({ id: "a" });

		tabA.library.toggleLike(track);

		// Tab B still shows an empty heart; pressing it means "like".
		expect(tabB.library.toggleLike(track)).toBe("liked");
		expect(ids(storedLibrary().liked)).toEqual(["a"]);

		tabA.close();
		tabB.close();
	});
});

describe("refreshTrack", () => {
	it("replaces saved copies with fresh metadata, keeping order", () => {
		library.toggleLike(makeTrack({ id: "a" }));
		library.toggleLike(makeTrack({ id: "b", url: "https://old.example/b" }));
		library.toggleLike(makeTrack({ id: "c" }));
		library.recordPlay(makeTrack({ id: "b", url: "https://old.example/b" }));

		library.refreshTrack(makeTrack({ id: "b", url: "https://new.example/b" }));

		const { liked, history } = libraryStore.get();
		expect(liked.map((track) => track.id)).toEqual(["c", "b", "a"]);
		expect(liked[1].url).toBe("https://new.example/b");
		expect(history[0].track.url).toBe("https://new.example/b");
		expect(storedLibrary().liked[1].url).toBe("https://new.example/b");
	});

	it("does not write when nothing changed", () => {
		library.toggleLike(makeTrack({ id: "a" }));
		localStorage.removeItem(STORAGE_KEY);

		library.refreshTrack(makeTrack({ id: "a" }));
		library.refreshTrack(makeTrack({ id: "unknown" }));

		expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
	});
});
