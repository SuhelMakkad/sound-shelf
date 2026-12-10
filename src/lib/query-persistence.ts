/**
 * Persists a bounded slice of the TanStack Query cache to localStorage so
 * reloads and return visits reuse metadata instead of spending the anonymous
 * API budget. Restoration is synchronous and happens before the router is
 * created, so route loaders see restored data.
 *
 * What to keep is decided by the caller (`select`); this module only handles
 * storage, versioning, expiry, throttling and size limits.
 */
import {
	type DehydratedState,
	dehydrate,
	hydrate,
	type QueryClient,
} from "@tanstack/react-query";

export type DehydratedQuery = DehydratedState["queries"][number];

export interface QueryPersistenceOptions {
	storageKey: string;
	/** Bump when the shape of cached data changes; old snapshots are dropped. */
	buster: string;
	/** Snapshots older than this are ignored on restore. */
	maxAge: number;
	/** Picks and trims the queries worth keeping. */
	select: (queries: DehydratedQuery[]) => DehydratedQuery[];
	throttleMs?: number;
	/**
	 * Size budget in UTF-16 code units (string length), the unit browsers
	 * count against the localStorage quota.
	 */
	maxLength?: number;
}

interface Snapshot {
	buster: string;
	timestamp: number;
	state: DehydratedState;
}

const DEFAULT_THROTTLE_MS = 1000;
const DEFAULT_MAX_LENGTH = 1_500_000;

function getStorage() {
	try {
		return typeof window === "undefined" ? null : window.localStorage;
	} catch {
		return null;
	}
}

export function restoreQueryCache(
	client: QueryClient,
	options: QueryPersistenceOptions,
) {
	const storage = getStorage();
	if (!storage) return;

	try {
		const raw = storage.getItem(options.storageKey);
		if (!raw) return;

		const snapshot = JSON.parse(raw) as Snapshot;
		const expired = Date.now() - snapshot.timestamp > options.maxAge;

		if (snapshot.buster !== options.buster || expired) {
			storage.removeItem(options.storageKey);

			return;
		}

		hydrate(client, snapshot.state);
	} catch {
		// Corrupt snapshot or storage that throws on access. Clearing it is
		// best effort too: startup must never fail because of the cache.
		try {
			storage.removeItem(options.storageKey);
		} catch {
			// Nothing more to do.
		}
	}
}

function serialize(client: QueryClient, options: QueryPersistenceOptions) {
	const maxLength = options.maxLength ?? DEFAULT_MAX_LENGTH;
	const dehydrated = dehydrate(client, {
		shouldDehydrateQuery: (query) => query.state.status === "success",
		shouldDehydrateMutation: () => false,
	});

	let queries = options.select(dehydrated.queries);

	// Drop the oldest entries until the snapshot fits the size budget.
	while (queries.length > 0) {
		const snapshot: Snapshot = {
			buster: options.buster,
			timestamp: Date.now(),
			state: { mutations: [], queries },
		};
		const json = JSON.stringify(snapshot);
		if (json.length <= maxLength) return json;

		queries = [...queries]
			.sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
			.slice(0, Math.floor(queries.length * 0.75));
	}

	return null;
}

/** Writes the cache to storage (throttled) whenever it changes. Returns an unsubscribe. */
export function persistQueryCache(
	client: QueryClient,
	options: QueryPersistenceOptions,
) {
	const storage = getStorage();
	if (!storage) return () => {};

	const throttleMs = options.throttleMs ?? DEFAULT_THROTTLE_MS;
	let timer: ReturnType<typeof setTimeout> | null = null;

	function write() {
		timer = null;

		try {
			const json = serialize(client, options);

			if (json) storage?.setItem(options.storageKey, json);
			else storage?.removeItem(options.storageKey);
		} catch {
			// Quota exceeded or storage disabled: persistence is best effort.
		}
	}

	function schedule() {
		if (!timer) timer = setTimeout(write, throttleMs);
	}

	function flush() {
		if (!timer) return;

		clearTimeout(timer);
		write();
	}

	const unsubscribe = client.getQueryCache().subscribe((event) => {
		const succeeded =
			event.type === "updated" && event.action.type === "success";

		if (succeeded || event.type === "removed") schedule();
	});

	window.addEventListener("pagehide", flush);

	return () => {
		unsubscribe();
		window.removeEventListener("pagehide", flush);
		flush();
	};
}
