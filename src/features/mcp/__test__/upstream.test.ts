import { describe, expect, it, vi } from "vitest";
import {
	CREDENTIALS_BACKOFF_MS,
	cacheTtlSeconds,
	createOpenverseTransport,
} from "../upstream";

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

const isTokenCall = (input: RequestInfo | URL) =>
	String(input).includes("auth_tokens");

const CREDENTIALS = { clientId: "id", clientSecret: "secret" };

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

	it("fails reads the token is refused for, without retrying, then goes anonymous", async () => {
		const upstream = vi.fn(
			async (input: RequestInfo | URL, init?: RequestInit) => {
				if (isTokenCall(input)) return tokenResponse();

				const auth = new Headers(init?.headers).get("Authorization");
				return auth ? json({}, { status: 401 }) : json({ ok: true });
			},
		);
		const transport = createOpenverseTransport({
			credentials: CREDENTIALS,
			fetch: upstream,
		});
		const reads = () =>
			upstream.mock.calls.filter(([url]) => !isTokenCall(url));

		// Three reads in flight when the token is refused: one request each.
		const refused = await Promise.all([
			transport(SEARCH_URL),
			transport(`${SEARCH_URL}&page=2`),
			transport(`${SEARCH_URL}&page=3`),
		]);

		expect(refused.map((response) => response.status)).toEqual([401, 401, 401]);
		expect(reads()).toHaveLength(3);

		const next = await transport(SEARCH_URL);

		expect(await next.json()).toEqual({ ok: true });
		expect(reads()).toHaveLength(4);
		expect(
			upstream.mock.calls.filter(([url]) => isTokenCall(url)),
		).toHaveLength(1);
	});

	it("backs off after a failed token request instead of asking per read", async () => {
		let now = 0;
		const upstream = vi.fn(
			async (input: RequestInfo | URL, _init?: RequestInit) =>
				isTokenCall(input) ? json({}, { status: 401 }) : json({ ok: true }),
		);
		const transport = createOpenverseTransport({
			credentials: CREDENTIALS,
			fetch: upstream,
			now: () => now,
		});
		const tokenCalls = () =>
			upstream.mock.calls.filter(([url]) => isTokenCall(url));

		await transport(SEARCH_URL);
		await transport(`${SEARCH_URL}&page=2`);
		await transport(`${SEARCH_URL}&page=3`);
		expect(tokenCalls()).toHaveLength(1);

		now = CREDENTIALS_BACKOFF_MS + 1;
		await transport(SEARCH_URL);
		expect(tokenCalls()).toHaveLength(2);
	});

	it("gives the read its full time limit after a slow token request", async () => {
		let readSignal: AbortSignal | undefined;
		const upstream = vi.fn(
			async (input: RequestInfo | URL, init?: RequestInit) => {
				if (!isTokenCall(input)) {
					readSignal = init?.signal ?? undefined;
					return json({ ok: true });
				}

				// The token endpoint hangs until its own time limit gives up.
				return new Promise<Response>((_, reject) => {
					init?.signal?.addEventListener("abort", () =>
						reject(init.signal?.reason),
					);
				});
			},
		);
		const transport = createOpenverseTransport({
			credentials: CREDENTIALS,
			fetch: upstream,
			timeouts: { readMs: 40, tokenMs: 80 },
		});

		const response = await transport(SEARCH_URL);
		const headers = new Headers(upstream.mock.calls[1][1]?.headers);

		expect(response.ok).toBe(true);
		expect(readSignal?.aborted).toBe(false);
		expect(headers.has("Authorization")).toBe(false);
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
