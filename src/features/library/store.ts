/**
 * The user's library: liked tracks and listening history. It lives in
 * localStorage ("on this device") as track snapshots, so the library page
 * needs no API calls, and it is kept separate from the evictable query cache.
 */
import { createStore, useSelector } from "@tanstack/react-store";
import type { Audio } from "#/lib/openverse";

export const LIBRARY_STORAGE_KEY = "sound-shelf:library";
const STORAGE_VERSION = 1;
const MAX_HISTORY = 50;
export const MAX_LIKED = 500;
const MAX_TAGS = 12;

export interface HistoryEntry {
	track: Audio;
	playedAt: number;
}

export interface LibraryState {
	/** Newest first. */
	liked: Audio[];
	/** Newest first, unique by track id. */
	history: HistoryEntry[];
	/** True once localStorage has been read (after React hydration). */
	hydrated: boolean;
}

interface StoredLibrary {
	version: number;
	liked: Audio[];
	history: HistoryEntry[];
}

type PersistedLibrary = Pick<LibraryState, "liked" | "history">;

/**
 * What a like toggle did. `full`: nothing changed. `unsaved`: the change
 * applied in this tab, but storage refused it, so it may not be kept.
 */
export type LikeResult = "liked" | "unliked" | "full" | "unsaved";

const EMPTY_LIBRARY: LibraryState = { liked: [], history: [], hydrated: false };

export const libraryStore = createStore<LibraryState>(EMPTY_LIBRARY);

/** Drops bulky fields the UI never needs so storage stays small. */
function slim(track: Audio): Audio {
	return {
		...track,
		tags: track.tags?.slice(0, MAX_TAGS) ?? null,
		alt_files: null,
		fields_matched: null,
	};
}

function isTrack(value: unknown): value is Audio {
	if (!value || typeof value !== "object") return false;

	const track = value as Partial<Audio>;

	return typeof track.id === "string" && typeof track.license === "string";
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
	if (!value || typeof value !== "object") return false;

	const entry = value as Partial<HistoryEntry>;

	return isTrack(entry.track) && typeof entry.playedAt === "number";
}

function readStorage(): PersistedLibrary {
	const empty = { liked: [], history: [] };

	try {
		const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
		if (!raw) return empty;

		const parsed = JSON.parse(raw) as Partial<StoredLibrary>;
		if (parsed.version !== STORAGE_VERSION) return empty;

		return {
			liked: Array.isArray(parsed.liked) ? parsed.liked.filter(isTrack) : [],
			history: Array.isArray(parsed.history)
				? parsed.history.filter(isHistoryEntry)
				: [],
		};
	} catch {
		return empty;
	}
}

/** False when storage is full or disabled; the in-memory state stays. */
function writeStorage({ liked, history }: LibraryState) {
	const stored: StoredLibrary = { version: STORAGE_VERSION, liked, history };

	try {
		window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(stored));
		return true;
	} catch {
		return false;
	}
}

/** Applies a change and saves it; returns whether the save worked. */
function update(recipe: (state: LibraryState) => LibraryState) {
	const next = recipe(libraryStore.get());

	libraryStore.setState(() => next);

	return writeStorage(next);
}

export const library = {
	toggleLike(track: Audio): LikeResult {
		const { liked } = libraryStore.get();

		if (liked.some((item) => item.id === track.id)) {
			const saved = update((state) => ({
				...state,
				liked: state.liked.filter((item) => item.id !== track.id),
			}));

			return saved ? "unliked" : "unsaved";
		}

		// Likes are the user's own picks: never evict one to make room.
		if (liked.length >= MAX_LIKED) return "full";

		const saved = update((state) => ({
			...state,
			liked: [slim(track), ...state.liked],
		}));

		return saved ? "liked" : "unsaved";
	},

	/**
	 * Swaps fresh metadata (a renewed media URL, say) into saved copies of a
	 * track, keeping their order and liked state. No-op when nothing changed.
	 */
	refreshTrack(fresh: Audio) {
		const isOutdated = (track: Audio) =>
			track.id === fresh.id &&
			(track.url !== fresh.url || track.thumbnail !== fresh.thumbnail);

		const { liked, history } = libraryStore.get();
		const outdated =
			liked.some(isOutdated) ||
			history.some((entry) => isOutdated(entry.track));
		if (!outdated) return;

		const replacement = slim(fresh);

		update((state) => ({
			...state,
			liked: state.liked.map((track) =>
				track.id === fresh.id ? replacement : track,
			),
			history: state.history.map((entry) =>
				entry.track.id === fresh.id ? { ...entry, track: replacement } : entry,
			),
		}));
	},

	recordPlay(track: Audio) {
		update((state) => {
			const rest = state.history.filter((entry) => entry.track.id !== track.id);
			const entry = { track: slim(track), playedAt: Date.now() };

			return { ...state, history: [entry, ...rest].slice(0, MAX_HISTORY) };
		});
	},

	/** Returns false when storage refused the change (it applies in this tab). */
	removeFromHistory(id: string) {
		return update((state) => ({
			...state,
			history: state.history.filter((entry) => entry.track.id !== id),
		}));
	},

	/** Returns false when storage refused the change (it applies in this tab). */
	clearHistory() {
		return update((state) => ({ ...state, history: [] }));
	},

	/**
	 * Loads persisted state and keeps other tabs in sync. Called after
	 * hydration so the prerendered shell and first client render match.
	 */
	hydrate() {
		libraryStore.setState(() => ({ ...readStorage(), hydrated: true }));

		function onStorage(event: StorageEvent) {
			if (event.key !== LIBRARY_STORAGE_KEY) return;

			libraryStore.setState(() => ({ ...readStorage(), hydrated: true }));
		}

		window.addEventListener("storage", onStorage);

		return () => window.removeEventListener("storage", onStorage);
	},
};

export function useLibrary<S>(selector: (state: LibraryState) => S) {
	return useSelector(libraryStore, selector);
}

export function useIsLiked(id: string) {
	return useLibrary((state) => state.liked.some((track) => track.id === id));
}
