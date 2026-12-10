import { describe, expect, it, vi } from "vitest";
import { cacheTtlSeconds, createOpenverseTransport } from "../upstream";

const SEARCH_URL = "https://api.openverse.org/v1/audio/?q=rain";

function json(body: unknown, init: ResponseInit = {}) {
	return new Response(JSON.stringify(body), {
		headers: { "Content-Type": "application/json" },
		...init,
	});
}

/** A Map-backed stand-in for the Workers Cache API. */
function memoryCache() {
	const entries = new Map<string, Response>();

	return {
		entries,
		match: vi.fn(async (key: Request) => entries.get(key.url)?.clone()),
		put: vi.fn(async (key: Request, response: Response) => {
			entries.set(key.url, response);
		}),
	} as unknown as Cache & { entries: Map<string, Response> };
}

function tokenResponse(token = "abc", expiresIn = 3600) {
	return json({ access_token: token, expires_in: expiresIn });
}

describe("cacheTtlSeconds", () => {
	it("keeps track details longer than searches", () => {
		const detail = cacheTtlSeconds(
			new URL("https://api.openverse.org/v1/audio/123/"),
		);
		const search = cacheTtlSeconds(new URL(SEARCH_URL));

		expect(detail).toBeGreaterThan(search);
		expect(
			cacheTtlSeconds(new URL("https://api.openverse.org/v1/audio/1/related/")),
		).toBeLessThan(detail);
	});
});

describe("createOpenverseTransport", () => {
	it("serves repeat GETs from the edge cache", async () => {
		const cache = memoryCache();
		const upstream = vi.fn(async () => json({ results: [] }));
		const transport = createOpenverseTransport({ cache, fetch: upstream });

		await transport(SEARCH_URL);
		const second = await transport(SEARCH_URL);

		expect(upstream).toHaveBeenCalledTimes(1);
		expect(await second.json()).toEqual({ results: [] });
		expect(cache.entries.get(SEARCH_URL)?.headers.get("Cache-Control")).toBe(
			"public, max-age=3600",
		);
	});

	it("does not cache failures", async () => {
		const cache = memoryCache();
		const upstream = vi.fn(async () => json({ detail: "x" }, { status: 429 }));
		const transport = createOpenverseTransport({ cache, fetch: upstream });

		await transport(SEARCH_URL);
		await transport(SEARCH_URL);

		expect(upstream).toHaveBeenCalledTimes(2);
		expect(cache.entries.size).toBe(0);
	});

	it("hands the cache write to waitUntil", async () => {
		const cache = memoryCache();
		const waitUntil = vi.fn();
		const transport = createOpenverseTransport({
			cache,
			waitUntil,
			fetch: async () => json({}),
		});

		await transport(SEARCH_URL);

		expect(waitUntil).toHaveBeenCalledTimes(1);
	});

	it("sends a bearer token and reuses it until it expires", async () => {
		let now = 0;
		const upstream = vi.fn(
			async (input: RequestInfo | URL, _init?: RequestInit) =>
				String(input).includes("auth_tokens") ? tokenResponse() : json({}),
		);
		const transport = createOpenverseTransport({
			credentials: { clientId: "id", clientSecret: "secret" },
			fetch: upstream,
			now: () => now,
		});

		await transport(SEARCH_URL);
		await transport(SEARCH_URL);
		const tokenCalls = () =>
			upstream.mock.calls.filter(([url]) =>
				String(url).includes("auth_tokens"),
			);

		expect(tokenCalls()).toHaveLength(1);
		const headers = new Headers(upstream.mock.calls[1][1]?.headers);
		expect(headers.get("Authorization")).toBe("Bearer abc");

		now = 3600 * 1000;
		await transport(SEARCH_URL);
		expect(tokenCalls()).toHaveLength(2);
	});

	it("falls back to anonymous requests when the token is refused", async () => {
		const upstream = vi.fn(
			async (input: RequestInfo | URL, init?: RequestInit) => {
				if (String(input).includes("auth_tokens")) return tokenResponse();

				const auth = new Headers(init?.headers).get("Authorization");
				return auth ? json({}, { status: 401 }) : json({ ok: true });
			},
		);
		const transport = createOpenverseTransport({
			credentials: { clientId: "id", clientSecret: "secret" },
			fetch: upstream,
		});

		const response = await transport(SEARCH_URL);
		const apiCalls = () =>
			upstream.mock.calls.filter(
				([url]) => !String(url).includes("auth_tokens"),
			);

		expect(await response.json()).toEqual({ ok: true });
		expect(apiCalls()).toHaveLength(2);

		// Credentials stay off for a while, so later requests cost one call.
		await transport(SEARCH_URL);
		expect(apiCalls()).toHaveLength(3);
	});

	it("works anonymously when the token endpoint fails", async () => {
		const upstream = vi.fn(
			async (input: RequestInfo | URL, _init?: RequestInit) =>
				String(input).includes("auth_tokens")
					? json({}, { status: 500 })
					: json({ ok: true }),
		);
		const transport = createOpenverseTransport({
			credentials: { clientId: "id", clientSecret: "secret" },
			fetch: upstream,
		});

		const response = await transport(SEARCH_URL);
		const headers = new Headers(upstream.mock.calls[1][1]?.headers);

		expect(response.ok).toBe(true);
		expect(headers.has("Authorization")).toBe(false);
	});
});
