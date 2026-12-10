/**
 * The MCP server's transport to Openverse. Every agent shares the Worker's
 * outbound IP, and with it one anonymous rate budget, so responses are cached
 * at the edge and optional API credentials raise the limits.
 *
 * Framework-free: the Worker passes `caches.default`, `waitUntil` and its
 * secrets in, and tests pass fakes.
 */

import { OPENVERSE_API_BASE } from "#/lib/openverse";

const MINUTE = 60;
const HOUR = 60 * MINUTE;

const TOKEN_URL = `${OPENVERSE_API_BASE}/auth_tokens/token/`;
const USER_AGENT = "SoundShelf-MCP/1.0";

/**
 * Upstream calls give up after this long, so a tool call never hangs.
 * Uncached Openverse searches often take 6–8 s, so this leaves headroom
 * while two calls still fit well inside common MCP client timeouts.
 */
export const UPSTREAM_TIMEOUT_MS = 20_000;

/**
 * After Openverse refuses our token, requests go out anonymously for this
 * long, so broken credentials cost at most one extra request per window.
 */
export const CREDENTIALS_BACKOFF_MS = 10 * 60 * 1000;

export interface OpenverseCredentials {
	clientId: string;
	clientSecret: string;
}

export interface UpstreamOptions {
	/** `caches.default` on Workers. Without it, nothing is cached at the edge. */
	cache?: Cache;
	/** Keeps the cache write alive after the response is sent. */
	waitUntil?: (promise: Promise<unknown>) => void;
	credentials?: OpenverseCredentials;
	fetch?: typeof fetch;
	now?: () => number;
}

/**
 * How long a successful response may be served from the edge cache. Search
 * results drift slowly; track metadata and stats hardly ever change.
 */
export function cacheTtlSeconds(url: URL) {
	const path = url.pathname;

	if (path.endsWith("/related/")) return 6 * HOUR;
	if (path.endsWith("/stats/")) return 24 * HOUR;
	if (/\/audio\/[^/]+\/$/.test(path)) return 24 * HOUR;

	return HOUR;
}

interface CachedToken {
	value: string;
	expiresAt: number;
}

/**
 * Builds a `fetch` for `openverseFetch`. GETs are served from the edge cache
 * when possible, sent with a bearer token when credentials are configured,
 * and bounded by a timeout.
 */
export function createOpenverseTransport(
	options: UpstreamOptions = {},
): typeof fetch {
	const upstream = options.fetch ?? fetch;
	const now = options.now ?? Date.now;
	let token: CachedToken | null = null;
	let pendingToken: Promise<CachedToken | null> | null = null;
	let anonymousUntil = 0;

	async function requestToken(credentials: OpenverseCredentials) {
		try {
			const response = await upstream(TOKEN_URL, {
				method: "POST",
				headers: {
					"Content-Type": "application/x-www-form-urlencoded",
					"User-Agent": USER_AGENT,
				},
				body: new URLSearchParams({
					grant_type: "client_credentials",
					client_id: credentials.clientId,
					client_secret: credentials.clientSecret,
				}),
				signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
			});
			if (!response.ok) return null;

			const body = (await response.json()) as {
				access_token?: string;
				expires_in?: number;
			};
			if (!body.access_token) return null;

			// Renew a minute early so a request never carries an expired token.
			const lifetime = Math.max(MINUTE, (body.expires_in ?? HOUR) - MINUTE);

			return { value: body.access_token, expiresAt: now() + lifetime * 1000 };
		} catch {
			// Anonymous access still works, so a token failure is not fatal.
			return null;
		}
	}

	async function accessToken() {
		const credentials = options.credentials;
		if (!credentials || now() < anonymousUntil) return null;
		if (token && token.expiresAt > now()) return token.value;

		pendingToken ??= requestToken(credentials).finally(() => {
			pendingToken = null;
		});
		token = await pendingToken;

		return token?.value ?? null;
	}

	async function send(url: string, signal: AbortSignal, bearer: string | null) {
		const headers = new Headers({
			Accept: "application/json",
			"User-Agent": USER_AGENT,
		});
		if (bearer) headers.set("Authorization", `Bearer ${bearer}`);

		return upstream(url, { headers, signal });
	}

	return async (input, init) => {
		const url = new URL(input instanceof Request ? input.url : String(input));
		const method = init?.method ?? "GET";
		const signal = init?.signal
			? AbortSignal.any([init.signal, AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)])
			: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);

		if (method !== "GET") return upstream(input, { ...init, signal });

		// The cache key carries no credentials: every caller sees the same data.
		const key = new Request(url.toString());
		const cached = await options.cache?.match(key).catch(() => undefined);
		if (cached) return cached;

		const bearer = await accessToken();
		let response = await send(url.toString(), signal, bearer);

		if (response.status === 401 && bearer) {
			// A revoked token or bad credentials: go anonymous for a while.
			token = null;
			anonymousUntil = now() + CREDENTIALS_BACKOFF_MS;
			response = await send(url.toString(), signal, null);
		}

		if (response.ok && options.cache) {
			const copy = new Response(response.clone().body, response);
			copy.headers.set(
				"Cache-Control",
				`public, max-age=${cacheTtlSeconds(url)}`,
			);
			copy.headers.delete("Set-Cookie");

			const write = options.cache.put(key, copy).catch(() => undefined);
			if (options.waitUntil) options.waitUntil(write);
			else await write;
		}

		return response;
	};
}
