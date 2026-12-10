/**
 * Openverse reads for the MCP tools. One catalog lives per Worker isolate:
 * it remembers recent responses, shares in-flight requests, and seeds track
 * details from search results, so a follow-up `get_audio` on a result costs
 * no upstream request. Rate-limit cooldowns come from `openverseFetch`.
 */

import {
	type Audio,
	buildUrl,
	openverseFetch,
	type Paginated,
} from "#/lib/openverse";
import { cacheTtlSeconds } from "./upstream";

/** Openverse ids are UUIDs; anything else never reaches the API. */
const ID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_ENTRIES = 500;

export type SearchParams = Record<string, string | number>;

export interface Catalog {
	search(params: SearchParams): Promise<Paginated<Audio>>;
	detail(id: string): Promise<Audio>;
	related(id: string): Promise<Audio[]>;
}

export interface CatalogOptions {
	/** The transport `openverseFetch` uses, e.g. from `createOpenverseTransport`. */
	fetch?: typeof fetch;
	now?: () => number;
}

interface Entry {
	expiresAt: number;
	value: Promise<unknown>;
}

export function isAudioId(id: string) {
	return ID_PATTERN.test(id);
}

/** Sorted params give equal searches one URL, so they share cache entries. */
export function canonicalParams(params: SearchParams): SearchParams {
	return Object.fromEntries(
		Object.entries(params).sort(([a], [b]) => a.localeCompare(b)),
	);
}

export function createCatalog(options: CatalogOptions = {}): Catalog {
	const now = options.now ?? Date.now;
	const entries = new Map<string, Entry>();

	function remember<T>(key: string, value: Promise<T>) {
		const url = new URL(key);

		entries.delete(key);
		entries.set(key, {
			expiresAt: now() + cacheTtlSeconds(url) * 1000,
			value,
		});

		// Oldest first: Map keeps insertion order.
		while (entries.size > MAX_ENTRIES) {
			const oldest = entries.keys().next().value;
			if (oldest === undefined) break;

			entries.delete(oldest);
		}

		// A failed request must not be served to the next caller.
		value.catch(() => {
			if (entries.get(key)?.value === value) entries.delete(key);
		});
	}

	function read<T>(path: string, params?: SearchParams): Promise<T> {
		const key = buildUrl(path, params);
		const hit = entries.get(key);
		if (hit && hit.expiresAt > now()) return hit.value as Promise<T>;

		const value = openverseFetch<T>(path, { params, fetch: options.fetch });
		remember(key, value);

		return value;
	}

	function seedDetails(items: Audio[]) {
		for (const audio of items) {
			const key = buildUrl(detailPath(audio.id));
			if (!entries.has(key)) remember(key, Promise.resolve(audio));
		}
	}

	return {
		async search(params) {
			const page = await read<Paginated<Audio>>(
				"/audio/",
				canonicalParams(params),
			);
			seedDetails(page.results);

			return page;
		},

		detail(id) {
			return read<Audio>(detailPath(id));
		},

		async related(id) {
			const page = await read<Paginated<Audio>>(`${detailPath(id)}related/`);
			seedDetails(page.results);

			return page.results;
		},
	};
}

function detailPath(id: string) {
	if (!isAudioId(id)) throw new TypeError(`Not an Openverse audio id: ${id}`);

	return `/audio/${id}/`;
}
