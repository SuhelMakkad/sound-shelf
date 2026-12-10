/**
 * The Sound Shelf MCP server, built with TanStack AI's `createMCPServer`.
 * It is stateless (MCP 2026-07-28, and 2025 clients without sessions), so
 * any Worker instance can answer any request.
 */

import { createMCPServer } from "@tanstack/ai-mcp/server";
import { TOOLS, type ToolServices } from "./tools";

export const MCP_PATH = "/mcp";
export const SETUP_PATH = "/ai";

export const SERVER_INFO = {
	name: "sound-shelf",
	version: "1.0.0",
} as const;

export const mcpServer = createMCPServer({
	...SERVER_INFO,
	tools: TOOLS,
	onerror: (error) => console.error("[mcp]", error),
});

export interface McpRequestOptions {
	/**
	 * Browser origins allowed besides this site and local dev tools, from the
	 * `MCP_ALLOWED_ORIGINS` variable. `"*"` allows every origin.
	 */
	allowedOrigins?: readonly string[] | "*";
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * MCP requires servers to validate Origin against DNS rebinding. Native
 * clients (Claude Code, Cursor, hosted connectors) send none and pass. A
 * browser page passes when it is this site, a local tool such as the MCP
 * Inspector, or an origin the deployment allows.
 */
export function isAllowedOrigin(
	origin: string | null,
	requestUrl: string,
	allowedOrigins: McpRequestOptions["allowedOrigins"] = [],
) {
	if (origin === null) return true;
	if (allowedOrigins === "*") return true;

	let url: URL;
	try {
		url = new URL(origin);
	} catch {
		return false;
	}

	if (url.origin === new URL(requestUrl).origin) return true;
	if (LOCAL_HOSTS.has(url.hostname) || url.hostname.endsWith(".localhost"))
		return true;

	return allowedOrigins.includes(url.origin);
}

const ALLOWED_HEADERS =
	"Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Mcp-Method, Mcp-Name, Last-Event-ID";

function corsHeaders(origin: string | null, request: Request) {
	const headers = new Headers({ Vary: "Origin" });
	if (origin === null) return headers;

	headers.set("Access-Control-Allow-Origin", origin);
	headers.set(
		"Access-Control-Expose-Headers",
		"Mcp-Session-Id, Mcp-Protocol-Version",
	);

	if (request.method === "OPTIONS") {
		headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
		// Echo what the browser asks for: newer protocol revisions add Mcp-*
		// headers, and the origin is already trusted.
		headers.set(
			"Access-Control-Allow-Headers",
			request.headers.get("Access-Control-Request-Headers") ?? ALLOWED_HEADERS,
		);
		headers.set("Access-Control-Max-Age", "86400");
	}

	return headers;
}

function withHeaders(response: Response, extra: Headers) {
	const copy = new Response(response.body, response);

	for (const [name, value] of extra) copy.headers.set(name, value);

	return copy;
}

function forbiddenOrigin() {
	return Response.json(
		{
			jsonrpc: "2.0",
			id: null,
			error: { code: -32000, message: "Origin not allowed." },
		},
		{ status: 403 },
	);
}

/** A person opened the endpoint in a browser tab, not an MCP client. */
export function isBrowserNavigation(request: Request) {
	if (request.method !== "GET") return false;

	const mode = request.headers.get("Sec-Fetch-Mode");
	if (mode) return mode === "navigate";

	return (request.headers.get("Accept") ?? "").includes("text/html");
}

export async function handleMcpRequest(
	request: Request,
	services: ToolServices,
	options: McpRequestOptions = {},
): Promise<Response> {
	// Pasting the URL into a browser lands on the setup guide instead of a
	// protocol error. MCP clients never navigate, so their GETs pass through.
	if (isBrowserNavigation(request)) {
		return Response.redirect(new URL(SETUP_PATH, request.url).toString(), 302);
	}

	const origin = request.headers.get("Origin");
	if (!isAllowedOrigin(origin, request.url, options.allowedOrigins)) {
		return forbiddenOrigin();
	}

	const cors = corsHeaders(origin, request);
	if (request.method === "OPTIONS") {
		return new Response(null, { status: 204, headers: cors });
	}

	const response = await mcpServer.handle(request, { context: services });

	return withHeaders(response, cors);
}
