/**
 * The part of the Workers runtime module this app uses. Declared here so the
 * browser-oriented tsconfig does not need the full Workers type set, which
 * clashes with the DOM types.
 */
declare module "cloudflare:workers" {
	export const env: {
		/** Optional Openverse API client, for higher rate limits. */
		OPENVERSE_CLIENT_ID?: string;
		OPENVERSE_CLIENT_SECRET?: string;
		/** Extra browser origins allowed to call /mcp, comma-separated, or "*". */
		MCP_ALLOWED_ORIGINS?: string;
	};

	export function waitUntil(promise: Promise<unknown>): void;
}
