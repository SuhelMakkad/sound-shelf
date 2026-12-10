/**
 * Wires the MCP server to the Cloudflare Workers runtime: secrets from the
 * environment, the edge cache, and `waitUntil` for cache writes. One catalog
 * per isolate keeps its memory cache and token across requests.
 */

import { env, waitUntil } from "cloudflare:workers";
import { type Catalog, createCatalog } from "./catalog";
import { handleMcpRequest } from "./mcp-server";
import { createOpenverseTransport } from "./upstream";

let catalog: Catalog | undefined;

function credentials() {
	const clientId = env.OPENVERSE_CLIENT_ID;
	const clientSecret = env.OPENVERSE_CLIENT_SECRET;

	return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

function isolateCatalog() {
	catalog ??= createCatalog({
		fetch: createOpenverseTransport({
			// `caches.default` exists on Workers (a no-op on workers.dev hosts).
			cache: (globalThis.caches as { default?: Cache } | undefined)?.default,
			waitUntil,
			credentials: credentials(),
		}),
	});

	return catalog;
}

/** `MCP_ALLOWED_ORIGINS`: comma-separated browser origins, or "*". */
function allowedOrigins() {
	const value = env.MCP_ALLOWED_ORIGINS?.trim();
	if (!value) return [];
	if (value === "*") return "*" as const;

	return value
		.split(",")
		.map((origin) => origin.trim().replace(/\/+$/, ""))
		.filter(Boolean);
}

export function serveMcp(request: Request) {
	return handleMcpRequest(
		request,
		{ catalog: isolateCatalog(), origin: new URL(request.url).origin },
		{ allowedOrigins: allowedOrigins() },
	);
}
