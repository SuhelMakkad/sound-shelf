import { createFileRoute } from "@tanstack/react-router";
import { serveMcp } from "#/features/mcp/worker.server";

/**
 * The MCP endpoint. Only this path (and /llms.txt) runs the Worker; every
 * other URL is served from static assets with the SPA shell.
 */
export const Route = createFileRoute("/mcp")({
	server: {
		handlers: {
			GET: ({ request }) => serveMcp(request),
			POST: ({ request }) => serveMcp(request),
			DELETE: ({ request }) => serveMcp(request),
			OPTIONS: ({ request }) => serveMcp(request),
		},
	},
});
