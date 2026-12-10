import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type DehydratedQuery,
	persistQueryCache,
	type QueryPersistenceOptions,
	restoreQueryCache,
} from "../query-persistence";

const options: QueryPersistenceOptions = {
	storageKey: "test:cache",
	buster: "v1",
	maxAge: 60_000,
	select: (queries: DehydratedQuery[]) => queries,
	throttleMs: 0,
};

function writeSnapshot(timestamp: number, buster = options.buster) {
	const client = new QueryClient();
	const stop = persistQueryCache(client, options);

	client.setQueryData(["greeting"], "hello");
	stop();

	const snapshot = JSON.parse(localStorage.getItem(options.storageKey) ?? "{}");
	localStorage.setItem(
		options.storageKey,
		JSON.stringify({ ...snapshot, timestamp, buster }),
	);
}

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
});

describe("restoreQueryCache", () => {
	it("restores a fresh snapshot", () => {
		writeSnapshot(Date.now());

		const client = new QueryClient();
		restoreQueryCache(client, options);

		expect(client.getQueryData(["greeting"])).toBe("hello");
	});

	it("drops an expired snapshot", () => {
		writeSnapshot(Date.now() - options.maxAge - 1);

		const client = new QueryClient();
		restoreQueryCache(client, options);

		expect(client.getQueryData(["greeting"])).toBeUndefined();
		expect(localStorage.getItem(options.storageKey)).toBeNull();
	});

	it("drops a corrupt snapshot", () => {
		localStorage.setItem(options.storageKey, "{not json");

		restoreQueryCache(new QueryClient(), options);

		expect(localStorage.getItem(options.storageKey)).toBeNull();
	});

	it("never throws when storage access is denied", () => {
		const denied = () => {
			throw new DOMException("Access denied", "SecurityError");
		};
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(denied);
		vi.spyOn(Storage.prototype, "removeItem").mockImplementation(denied);

		expect(() => restoreQueryCache(new QueryClient(), options)).not.toThrow();
	});
});

describe("persistQueryCache", () => {
	it("writes on pagehide without waiting for the throttle", () => {
		const client = new QueryClient();
		const stop = persistQueryCache(client, { ...options, throttleMs: 60_000 });

		client.setQueryData(["greeting"], "hello");
		expect(localStorage.getItem(options.storageKey)).toBeNull();

		window.dispatchEvent(new Event("pagehide"));
		expect(localStorage.getItem(options.storageKey)).toContain("hello");

		stop();
	});

	it("drops the oldest queries until the snapshot fits", () => {
		function persistItems(maxLength?: number) {
			const client = new QueryClient();
			const stop = persistQueryCache(client, { ...options, maxLength });

			for (let i = 0; i < 10; i++) {
				client.setQueryData(["item", i], "x".repeat(100), {
					updatedAt: 1_000 + i,
				});
			}
			stop();

			return localStorage.getItem(options.storageKey) ?? "";
		}

		// Measure the full snapshot, then allow only half of it.
		const maxLength = Math.floor(persistItems().length / 2);
		localStorage.clear();

		const raw = persistItems(maxLength);
		const kept = JSON.parse(raw).state.queries.map(
			(query: DehydratedQuery) => query.queryKey[1],
		);

		expect(raw.length).toBeLessThanOrEqual(maxLength);
		expect(kept.length).toBeGreaterThan(0);
		expect(kept.length).toBeLessThan(10);
		expect(Math.min(...kept)).toBe(10 - kept.length);
	});
});
