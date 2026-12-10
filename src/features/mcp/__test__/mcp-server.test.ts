// @vitest-environment node
import {
	Client,
	StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { describe, expect, it } from "vitest";
import { OpenverseError } from "#/lib/openverse";
import {
	handleMcpRequest,
	isAllowedOrigin,
	isBrowserNavigation,
} from "../mcp-server";
import { fakeCatalog, makeAudio, page } from "./fake-catalog";

const ENDPOINT = "https://shelf.example/mcp";

function services() {
	const track = makeAudio({ title: "Gentle rain", creator: "Ana" });
	const { catalog, searches } = fakeCatalog(() => page([track]), [track]);

	return {
		track,
		searches,
		services: { catalog, origin: "https://shelf.example" },
	};
}

function rpc(body: unknown, headers: Record<string, string> = {}) {
	return new Request(ENDPOINT, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Accept: "application/json, text/event-stream",
			...headers,
		},
		body: JSON.stringify(body),
	});
}

/** Reads a JSON-RPC message from a JSON or single-event SSE response. */
async function readMessage(response: Response) {
	const text = await response.text();
	const data = text.startsWith("{")
		? text
		: text
				.split("\n")
				.find((line) => line.startsWith("data: "))
				?.slice(6);

	return JSON.parse(data ?? "null");
}

describe("isAllowedOrigin", () => {
	it("allows native clients, this site and local tools", () => {
		expect(isAllowedOrigin(null, ENDPOINT)).toBe(true);
		expect(isAllowedOrigin("https://shelf.example", ENDPOINT)).toBe(true);
		expect(isAllowedOrigin("http://localhost:6274", ENDPOINT)).toBe(true);
		expect(isAllowedOrigin("http://127.0.0.1:5173", ENDPOINT)).toBe(true);
	});

	it("rejects other origins unless configured", () => {
		expect(isAllowedOrigin("https://evil.example", ENDPOINT)).toBe(false);
		expect(isAllowedOrigin("null", ENDPOINT)).toBe(false);
		expect(
			isAllowedOrigin("https://app.example", ENDPOINT, ["https://app.example"]),
		).toBe(true);
		expect(isAllowedOrigin("https://any.example", ENDPOINT, "*")).toBe(true);
	});
});

describe("isBrowserNavigation", () => {
	it("tells a browser tab from a protocol GET", () => {
		const navigate = new Request(ENDPOINT, {
			headers: { "Sec-Fetch-Mode": "navigate", Accept: "text/html" },
		});
		const stream = new Request(ENDPOINT, {
			headers: { Accept: "text/event-stream" },
		});

		expect(isBrowserNavigation(navigate)).toBe(true);
		expect(isBrowserNavigation(stream)).toBe(false);
	});
});

describe("handleMcpRequest", () => {
	it("sends people who open the URL to the setup guide", async () => {
		const response = await handleMcpRequest(
			new Request(ENDPOINT, { headers: { Accept: "text/html" } }),
			services().services,
		);

		expect(response.status).toBe(302);
		expect(response.headers.get("Location")).toBe("https://shelf.example/ai");
	});

	it("refuses browser origins that are not allowed", async () => {
		const response = await handleMcpRequest(
			rpc(
				{ jsonrpc: "2.0", id: 1, method: "tools/list" },
				{ Origin: "https://evil.example" },
			),
			services().services,
		);

		expect(response.status).toBe(403);
	});

	it("answers CORS preflights for allowed origins", async () => {
		const response = await handleMcpRequest(
			new Request(ENDPOINT, {
				method: "OPTIONS",
				headers: {
					Origin: "https://app.example",
					"Access-Control-Request-Method": "POST",
					"Access-Control-Request-Headers":
						"content-type, mcp-method, mcp-name",
				},
			}),
			services().services,
			{ allowedOrigins: ["https://app.example"] },
		);

		expect(response.status).toBe(204);
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
			"https://app.example",
		);
		expect(response.headers.get("Access-Control-Allow-Headers")).toBe(
			"content-type, mcp-method, mcp-name",
		);
	});

	it("serves a 2025 client without a session", async () => {
		const { services: deps, track } = services();
		const headers = { "Mcp-Protocol-Version": "2025-06-18" };

		const init = await handleMcpRequest(
			rpc({
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: {
					protocolVersion: "2025-06-18",
					capabilities: {},
					clientInfo: { name: "test", version: "1" },
				},
			}),
			deps,
		);
		const listed = await handleMcpRequest(
			rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }, headers),
			deps,
		);
		const called = await handleMcpRequest(
			rpc(
				{
					jsonrpc: "2.0",
					id: 3,
					method: "tools/call",
					params: { name: "get_audio", arguments: { id: track.id } },
				},
				headers,
			),
			deps,
		);

		expect((await readMessage(init)).result.serverInfo.name).toBe(
			"sound-shelf",
		);
		expect(
			(await readMessage(listed)).result.tools.map(
				(tool: { name: string }) => tool.name,
			),
		).toEqual(["search_audio", "get_audio", "get_related_audio"]);
		expect((await readMessage(called)).result.content[0].text).toContain(
			"Gentle rain — Ana",
		);
	});

	it("serves the current protocol through the official client", async () => {
		const { services: deps, searches } = services();
		const client = new Client({ name: "test", version: "1" });

		await client.connect(
			new StreamableHTTPClientTransport(new URL(ENDPOINT), {
				fetch: (input, init) =>
					handleMcpRequest(new Request(input, init), deps),
			}),
		);

		const { tools } = await client.listTools();
		const search = tools.find((tool) => tool.name === "search_audio");
		const result = await client.callTool({
			name: "search_audio",
			arguments: { query: "rain", require_commercial_use: true, limit: 3 },
		});

		expect(search?.annotations).toMatchObject({
			readOnlyHint: true,
			openWorldHint: true,
		});
		expect(result.isError).toBeFalsy();
		expect(JSON.stringify(result.content)).toContain("Gentle rain");
		expect(searches[0]).toMatchObject({
			q: "rain",
			license_type: "commercial",
		});

		await client.close();
	});

	it("asks the model to retry when Openverse refuses the server's token", async () => {
		const { services: deps } = services();
		const refusing = {
			...deps,
			catalog: {
				...deps.catalog,
				search: async () => {
					throw new OpenverseError("Unauthorized", 401);
				},
			},
		};
		const client = new Client({ name: "test", version: "1" });

		await client.connect(
			new StreamableHTTPClientTransport(new URL(ENDPOINT), {
				fetch: (input, init) =>
					handleMcpRequest(new Request(input, init), refusing),
			}),
		);

		const result = await client.callTool({
			name: "search_audio",
			arguments: { query: "rain" },
		});

		expect(result.isError).toBe(true);
		expect(JSON.stringify(result.content)).toContain("Try the call again");

		await client.close();
	});

	it("returns input mistakes as tool errors the model can fix", async () => {
		const { services: deps } = services();
		const client = new Client({ name: "test", version: "1" });

		await client.connect(
			new StreamableHTTPClientTransport(new URL(ENDPOINT), {
				fetch: (input, init) =>
					handleMcpRequest(new Request(input, init), deps),
			}),
		);

		const result = await client.callTool({
			name: "get_audio",
			arguments: { id: "not-an-id" },
		});

		expect(result.isError).toBe(true);
		expect(JSON.stringify(result.content)).toContain(
			"is not an Openverse audio id",
		);

		await client.close();
	});
});
