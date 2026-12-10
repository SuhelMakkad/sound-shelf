/**
 * Minimal, framework-agnostic HTTP client for the Openverse API.
 * It knows nothing about React or caching; the query layer builds on it.
 */

import { getRateLimitRemaining, startRateLimitCooldown } from "./rate-limit";

export const OPENVERSE_API_BASE = "https://api.openverse.org/v1";

const RATE_LIMIT_MESSAGE =
	"Openverse is limiting requests from your network. Cached results still work.";

type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
	params?: Record<string, QueryValue>;
	signal?: AbortSignal;
	/**
	 * Transport override. The browser uses the global `fetch`; the MCP
	 * server passes one that adds edge caching and credentials.
	 */
	fetch?: typeof fetch;
}

export class OpenverseError extends Error {
	readonly status: number;
	/** Seconds the API asked us to wait before retrying, when known. */
	readonly retryAfter: number | null;
	readonly detail: unknown;

	constructor(
		message: string,
		status: number,
		options: { retryAfter?: number | null; detail?: unknown } = {},
	) {
		super(message);

		this.name = "OpenverseError";
		this.status = status;
		this.retryAfter = options.retryAfter ?? null;
		this.detail = options.detail;
	}

	get isNetworkError() {
		return this.status === 0;
	}

	get isRateLimited() {
		return this.status === 429;
	}

	get isNotFound() {
		return this.status === 404;
	}

	/** Client errors other than rate limiting will not succeed on retry. */
	get isRetryable() {
		return this.status === 0 || this.status >= 500;
	}
}

export function isOpenverseError(error: unknown): error is OpenverseError {
	return error instanceof OpenverseError;
}

export function buildUrl(path: string, params: RequestOptions["params"] = {}) {
	const url = new URL(`${OPENVERSE_API_BASE}${path}`);

	for (const [key, value] of Object.entries(params)) {
		if (value === undefined || value === null || value === "") continue;

		url.searchParams.set(key, String(value));
	}

	return url.toString();
}

function parseRetryAfter(header: string | null): number | null {
	if (!header) return null;

	const seconds = Number(header);
	if (Number.isFinite(seconds)) return Math.max(0, Math.ceil(seconds));

	const date = Date.parse(header);
	if (Number.isNaN(date)) return null;

	return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

function describeDetail(detail: unknown): string | null {
	if (typeof detail === "string") return detail;
	if (detail && typeof detail === "object") return JSON.stringify(detail);

	return null;
}

export async function openverseFetch<T>(
	path: string,
	{ params, signal, fetch: transport = fetch }: RequestOptions = {},
): Promise<T> {
	const remaining = getRateLimitRemaining();
	if (remaining > 0) {
		throw new OpenverseError(RATE_LIMIT_MESSAGE, 429, {
			retryAfter: remaining,
		});
	}

	let response: Response;

	try {
		response = await transport(buildUrl(path, params), {
			headers: { Accept: "application/json" },
			signal,
		});
	} catch (error) {
		if (signal?.aborted) throw error;

		throw new OpenverseError("Network error: could not reach Openverse.", 0, {
			detail: error,
		});
	}

	if (response.ok) return (await response.json()) as T;

	const body = await response.json().catch(() => null);
	const detail =
		body && typeof body === "object"
			? (body as { detail?: unknown }).detail
			: body;
	const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));

	if (response.status === 429) {
		startRateLimitCooldown(retryAfter);

		throw new OpenverseError(RATE_LIMIT_MESSAGE, 429, {
			retryAfter: getRateLimitRemaining(),
			detail,
		});
	}

	throw new OpenverseError(
		describeDetail(detail) ?? `Openverse request failed (${response.status}).`,
		response.status,
		{ retryAfter, detail },
	);
}
