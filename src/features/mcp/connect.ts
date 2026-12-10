/**
 * How to connect common AI clients to the MCP endpoint. Shared by the /ai
 * page and /llms.txt; browser-safe (no server imports).
 */

export interface ClientGuide {
	id: string;
	name: string;
	/** Where to put the snippet, or what to click. */
	how: string;
	snippet: string;
	language: "bash" | "json" | "text";
}

export function mcpEndpoint(origin: string) {
	return `${origin}/mcp`;
}

export function clientGuides(endpoint: string): ClientGuide[] {
	return [
		{
			id: "claude-code",
			name: "Claude Code",
			how: "Run in your terminal:",
			snippet: `claude mcp add --transport http sound-shelf ${endpoint}`,
			language: "bash",
		},
		{
			id: "claude",
			name: "Claude (web & desktop)",
			how: "Settings → Connectors → Add custom connector, then paste:",
			snippet: endpoint,
			language: "text",
		},
		{
			id: "chatgpt",
			name: "ChatGPT",
			how: "Settings → Apps & Connectors → Advanced → Developer mode, then create a connector with no authentication and this URL:",
			snippet: endpoint,
			language: "text",
		},
		{
			id: "codex",
			name: "Codex CLI",
			how: "Run in your terminal:",
			snippet: `codex mcp add sound-shelf --url ${endpoint}`,
			language: "bash",
		},
		{
			id: "cursor",
			name: "Cursor",
			how: "Add to .cursor/mcp.json:",
			snippet: JSON.stringify(
				{ mcpServers: { "sound-shelf": { url: endpoint } } },
				null,
				2,
			),
			language: "json",
		},
		{
			id: "vscode",
			name: "VS Code",
			how: "Add to .vscode/mcp.json:",
			snippet: JSON.stringify(
				{ servers: { "sound-shelf": { type: "http", url: endpoint } } },
				null,
				2,
			),
			language: "json",
		},
		{
			id: "other",
			name: "Other clients",
			how: "Any client that speaks Streamable HTTP takes the URL directly. For stdio-only clients, bridge it:",
			snippet: `npx -y mcp-remote ${endpoint}`,
			language: "bash",
		},
	];
}

export const TOOL_GUIDE = [
	{
		name: "search_audio",
		summary:
			"Find songs, sound effects and recordings by keywords, with license, length, format and source filters.",
	},
	{
		name: "get_audio",
		summary:
			"Full details for one result: what the license allows, ready-to-paste attribution and every file.",
	},
	{
		name: "get_related_audio",
		summary: "More like one result, by shared tags and metadata.",
	},
];

export const EXAMPLE_PROMPTS = [
	"Find calm piano music under 2 minutes that I can use commercially.",
	"I need an 8-bit coin pickup sound I can download as a WAV without signing in.",
	"Find rain on a window for a podcast intro and give me the attribution line.",
	"Get me three public-domain thunder recordings longer than 30 seconds.",
];

export function llmsTxt(origin: string) {
	const endpoint = mcpEndpoint(origin);

	return `# Sound Shelf

> Browse and listen to millions of openly licensed songs, sound effects and recordings from Openverse (Freesound, Jamendo, Wikimedia Commons). AI agents can search it through a public MCP server.

## MCP server

- Endpoint: ${endpoint} (Streamable HTTP, no authentication, read-only)
- Setup guide: ${origin}/ai

Tools:
${TOOL_GUIDE.map((tool) => `- ${tool.name}: ${tool.summary}`).join("\n")}

Search tips: use 1–4 keywords ("rain window", "calm piano"); every word must match. Put license, length and format needs in the filters, and pass a broader fallback_query.

## Pages

- [Search](${origin}/search?q=rain): results for a query; filters are URL parameters (source, length, license_type, category).
- [Track](${origin}/audio/{id}): one track with player, license and attribution.

## Licensing

Every track keeps its own Creative Commons or public-domain license. Check it, and credit the creator when the license requires it.
`;
}
