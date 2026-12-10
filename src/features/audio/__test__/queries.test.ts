import { InfiniteQueryObserver, QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AudioSearch, Paginated } from "#/lib/openverse";
import { searchAudio } from "#/lib/openverse";
import type { Audio } from "#/lib/openverse/types";
import { audioKeys, audioQueries } from "../queries";

vi.mock("#/lib/openverse", async (importOriginal) => ({
	...(await importOriginal<typeof import("#/lib/openverse")>()),
	searchAudio: vi.fn(),
}));

const search: AudioSearch = { q: "rain" };
const SEVEN_HOURS_AGO = Date.now() - 7 * 60 * 60 * 1000;

function page(n: number): Paginated<Audio> {
	return {
		page: n,
		page_count: 12,
		page_size: 20,
		result_count: 240,
		results: [],
	};
}

function seedSearch(client: QueryClient, pageCount: number) {
	const pages = Array.from({ length: pageCount }, (_, i) => page(i + 1));

	client.setQueryData(
		audioKeys.search(search),
		{ pages, pageParams: pages.map((p) => p.page) },
		{ updatedAt: SEVEN_HOURS_AGO },
	);
}

/** Mounts an observer, as a component would, and waits for any fetch. */
async function visit(client: QueryClient) {
	const observer = new InfiniteQueryObserver(
		client,
		audioQueries.search(search),
	);
	const unsubscribe = observer.subscribe(() => {});

	await vi.waitFor(() =>
		expect(observer.getCurrentResult().isFetching).toBe(false),
	);
	unsubscribe();
}

beforeEach(() => {
	vi.mocked(searchAudio).mockReset();
	vi.mocked(searchAudio).mockImplementation(async (_, pageNumber) =>
		page(Number(pageNumber)),
	);
});

describe("search revalidation", () => {
	it("revalidates a stale single-page search with one request", async () => {
		const client = new QueryClient();
		seedSearch(client, 1);

		await visit(client);

		expect(searchAudio).toHaveBeenCalledTimes(1);
	});

	it("serves a paged-through search from cache instead of refetching every page", async () => {
		const client = new QueryClient();
		seedSearch(client, 3);

		await visit(client);

		expect(searchAudio).not.toHaveBeenCalled();
	});
});
