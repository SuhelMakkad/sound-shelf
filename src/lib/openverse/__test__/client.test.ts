import { afterEach, describe, expect, it, vi } from "vitest";
import { buildUrl, OpenverseError, openverseFetch } from "../client";
import {
	DEFAULT_COOLDOWN_SECONDS,
	getRateLimitRemaining,
	resetRateLimit,
} from "../rate-limit";

function jsonResponse(body: unknown, init: ResponseInit = {}) {
	return new Response(JSON.stringify(body), {
		headers: { "Content-Type": "application/json" },
		...init,
	});
}

/** Runs a request that must fail and returns its OpenverseError. */
async function failure(
	path: string,
	options?: Parameters<typeof openverseFetch>[1],
) {
	const error: unknown = await openverseFetch(path, options).then(
		() => null,
		(caught: unknown) => caught,
	);
	if (!(error instanceof OpenverseError))
		throw new Error("Expected an OpenverseError");

	return error;
}

afterEach(() => {
	resetRateLimit();
	vi.unstubAllGlobals();
});

describe("buildUrl", () => {
	it("skips empty params", () => {
		expect(
			buildUrl("/audio/", { q: "rain", source: undefined, page: 2, tags: "" }),
		).toBe("https://api.openverse.org/v1/audio/?q=rain&page=2");
	});
});

describe("openverseFetch", () => {
	it("returns parsed JSON on success", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(jsonResponse({ ok: true })),
		);

		await expect(openverseFetch("/audio/")).resolves.toEqual({ ok: true });
	});

	it("surfaces API error details with the status", async () => {
		vi.stubGlobal(
			"fetch",
			vi
				.fn()
				.mockResolvedValue(
					jsonResponse({ detail: "Not found." }, { status: 404 }),
				),
		);

		const error = await failure("/audio/x/");

		expect(error).toBeInstanceOf(OpenverseError);
		expect(error.isNotFound).toBe(true);
		expect(error.isRetryable).toBe(false);
		expect(error.message).toBe("Not found.");
	});

	it("maps network failures to a retryable status 0 error", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
		);

		const error = await failure("/audio/");

		expect(error.isNetworkError).toBe(true);
		expect(error.isRetryable).toBe(true);
	});

	it("rethrows aborts untouched", async () => {
		const controller = new AbortController();
		controller.abort();
		const abort = new DOMException("Aborted", "AbortError");
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abort));

		await expect(
			openverseFetch("/audio/", { signal: controller.signal }),
		).rejects.toBe(abort);
	});

	it("starts a cooldown on 429 and short-circuits requests during it", async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValue(
				jsonResponse({ detail: "Throttled" }, { status: 429 }),
			);
		vi.stubGlobal("fetch", fetchMock);

		const first = await failure("/audio/");
		expect(first.isRateLimited).toBe(true);
		expect(getRateLimitRemaining()).toBe(DEFAULT_COOLDOWN_SECONDS);

		const second = await failure("/audio/");
		expect(second.isRateLimited).toBe(true);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it("honours a readable Retry-After header", async () => {
		vi.stubGlobal(
			"fetch",
			vi
				.fn()
				.mockResolvedValue(
					jsonResponse({}, { status: 429, headers: { "Retry-After": "5" } }),
				),
		);

		await openverseFetch("/audio/").catch(() => null);

		expect(getRateLimitRemaining()).toBe(5);
	});
});
