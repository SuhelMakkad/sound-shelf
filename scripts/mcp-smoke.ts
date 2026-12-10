/**
 * End-to-end check of a running MCP endpoint with the official MCP client:
 * lists the tools, runs a search, then opens the first result.
 *
 *   bun scripts/mcp-smoke.ts http://localhost:3000/mcp
 *   bun scripts/mcp-smoke.ts https://<your-worker>.workers.dev/mcp "rain"
 *
 * It calls the live Openverse API, so it uses two or three requests of the
 * anonymous rate limit.
 */

import {
	Client,
	StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";

const url = new URL(process.argv[2] ?? "http://localhost:3000/mcp");
const query = process.argv[3] ?? "rain";

function textOf(result: Awaited<ReturnType<Client["callTool"]>>) {
	const content = Array.isArray(result.content) ? result.content : [];

	return content
		.map((part) => (part.type === "text" ? part.text : `[${part.type}]`))
		.join("\n");
}

const client = new Client({ name: "sound-shelf-smoke", version: "1.0.0" });
await client.connect(new StreamableHTTPClientTransport(url));

const server = client.getServerVersion();
const { tools } = await client.listTools();

console.log(`server: ${server?.name} ${server?.version}`);
console.log(`tools: ${tools.map((tool) => tool.name).join(", ")}\n`);

const search = await client.callTool({
	name: "search_audio",
	arguments: { query, limit: 3 },
});
console.log(`search_audio ${JSON.stringify(query)}:\n${textOf(search)}\n`);

const structured = search.structuredContent as
	| { results?: Array<{ id: string }> }
	| undefined;
const firstId = structured?.results?.[0]?.id;

if (firstId) {
	const detail = await client.callTool({
		name: "get_audio",
		arguments: { id: firstId },
	});
	console.log(`get_audio ${firstId}:\n${textOf(detail)}`);
}

await client.close();

if (search.isError || !firstId) {
	process.exitCode = 1;
}
