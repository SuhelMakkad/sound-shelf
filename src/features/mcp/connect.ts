/**
 * How to connect common AI clients to the MCP endpoint. Shared by the /ai
 * page and /llms.txt; browser-safe (no server imports).
 */

import {
	CATEGORY_OPTIONS,
	LENGTH_OPTIONS,
	LICENSE_TYPE_OPTIONS,
	MAX_RESULTS,
	SOURCE_OPTIONS,
} from "#/lib/openverse";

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

function optionList(options: readonly { value: string; label: string }[]) {
	return options
		.map((option) => `\`${option.value}\` (${option.label})`)
		.join(", ");
}

/**
 * /llms.txt: what the site is, in plain facts, for agents and answer
 * engines that read it. Every value comes from the same code the site and
 * the MCP server use, so it cannot drift.
 */
export function llmsTxt(origin: string) {
	const endpoint = mcpEndpoint(origin);

	return `# Sound Shelf

> Sound Shelf is a free website for finding and playing openly licensed audio: millions of songs, sound effects and recordings from Openverse, which indexes Jamendo (independent music), Freesound (sound effects and field recordings) and Wikimedia Commons (speech, history and archives). No sign-up or payment. AI agents can search the same catalogue through a public MCP server.

Key facts:

- Every track keeps its own license: Creative Commons (BY, BY-SA, BY-ND, BY-NC, BY-NC-SA, BY-NC-ND), CC0, public domain mark, or Sampling+. Track pages explain what the license allows and give a ready-to-paste attribution line.
- Sound Shelf hosts no audio. Files stream from the original providers, and each track links to its source page for downloads.
- Freesound files on Sound Shelf are MP3 previews; Freesound's original WAV or FLAC files need a free Freesound account.
- Search matches titles and tags, not the sound itself, so listen before you choose. Openverse returns at most ${MAX_RESULTS} results per search.
- Liked tracks and listening history stay in the visitor's browser.

## MCP server

- Endpoint: ${endpoint} (Streamable HTTP, no authentication, read-only)
- Setup guide for Claude, ChatGPT, Codex, Cursor, VS Code and other clients: ${origin}/ai

Tools:
${TOOL_GUIDE.map((tool) => `- ${tool.name}: ${tool.summary}`).join("\n")}

Search tips: use 1–4 keywords ("rain window", "calm piano"); every word must match. Put license, length and format needs in the filters, and pass a broader fallback_query.

## Pages

- [Discover](${origin}/): search, curated topics and a daily featured shelf.
- [Search](${origin}/search?q=rain): results for \`q\`, narrowed by URL parameters: \`source\` ${optionList(SOURCE_OPTIONS)}; \`category\` ${optionList(CATEGORY_OPTIONS)}; \`length\` ${optionList(LENGTH_OPTIONS)}; \`license_type\` ${optionList(LICENSE_TYPE_OPTIONS)}, comma-separated.
- [Track](${origin}/audio/{id}): one track, by its Openverse id, with player, waveform, license, attribution, tags and related tracks.
- [Use with AI](${origin}/ai): how to connect an AI assistant to the MCP server.

## Licensing

Check each track's license before reuse, and credit the creator when the license requires it (every license except CC0 and the public domain mark). Non-commercial (NC) licenses forbid commercial use, no-derivatives (ND) licenses forbid sharing adapted versions. Sampling+ allows sampling and creative remixes, but not for advertising, and sharing the whole work only non-commercially; NC Sampling+ allows all of these only non-commercially. Openverse: https://openverse.org
`;
}
