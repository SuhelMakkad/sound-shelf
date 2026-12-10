import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";
import { persistQueryCache, restoreQueryCache } from "#/lib/query-persistence";
import { audioCachePersistence } from "../cache-policy";
import { audioKeys } from "../queries";

function page(n: number) {
	return {
		page: n,
		page_count: 12,
		page_size: 20,
		result_count: 240,
		results: [],
	};
}

afterEach(() => localStorage.clear());

function snapshotQueries() {
	const raw = localStorage.getItem(audioCachePersistence.storageKey);

	return raw ? JSON.parse(raw).state.queries : [];
}

describe("audio cache persistence", () => {
	it("keeps only the first page of searches and bounds counts", async () => {
		const client = new QueryClient();
		const stop = persistQueryCache(client, {
			...audioCachePersistence,
			throttleMs: 0,
		});

		client.setQueryData(audioKeys.search({ q: "rain" }), {
			pages: [page(1), page(2), page(3)],
			pageParams: [1, 2, 3],
		});
		for (let i = 0; i < 120; i++)
			client.setQueryData(audioKeys.detail(`id-${i}`), { id: `id-${i}` });
		client.setQueryData(audioKeys.related("x"), []);
		client.setQueryData(audioKeys.waveform("x"), { len: 1, points: [0.5] });

		await new Promise((resolve) => setTimeout(resolve, 10));
		stop();

		const queries = snapshotQueries();
		const search = queries.find(
			(query: { queryKey: unknown[] }) => query.queryKey[1] === "search",
		);
		const details = queries.filter(
			(query: { queryKey: unknown[] }) => query.queryKey[1] === "detail",
		);

		expect(search.state.data.pages).toHaveLength(1);
		expect(search.state.data.pageParams).toEqual([1]);
		expect(details).toHaveLength(100);
		expect(
			queries.some(
				(query: { queryKey: unknown[] }) => query.queryKey[1] === "related",
			),
		).toBe(false);
		expect(
			queries.some(
				(query: { queryKey: unknown[] }) => query.queryKey[1] === "waveform",
			),
		).toBe(false);
	});

	it("restores a fresh snapshot and drops stale or mismatched ones", () => {
		const source = new QueryClient();
		source.setQueryData(audioKeys.detail("a"), { id: "a" });
		const stop = persistQueryCache(source, {
			...audioCachePersistence,
			throttleMs: 0,
		});
		source.setQueryData(audioKeys.detail("b"), { id: "b" });
		stop();

		const restored = new QueryClient();
		restoreQueryCache(restored, audioCachePersistence);
		expect(restored.getQueryData(audioKeys.detail("b"))).toEqual({ id: "b" });

		const busted = new QueryClient();
		restoreQueryCache(busted, { ...audioCachePersistence, buster: "other" });
		expect(busted.getQueryData(audioKeys.detail("b"))).toBeUndefined();
		expect(localStorage.getItem(audioCachePersistence.storageKey)).toBeNull();
	});
});
