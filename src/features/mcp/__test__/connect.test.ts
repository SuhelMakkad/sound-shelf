import { describe, expect, it } from "vitest";
import { llmsTxt } from "../connect";

describe("llmsTxt", () => {
	const text = llmsTxt("https://soundshelf.hostleaf.cloud");

	it("links the MCP endpoint and the pages at the given origin", () => {
		expect(text).toContain("https://soundshelf.hostleaf.cloud/mcp");
		expect(text).toContain("(https://soundshelf.hostleaf.cloud/ai)");
		expect(text).toContain("(https://soundshelf.hostleaf.cloud/audio/{id})");
	});

	it("documents the search parameters the site accepts", () => {
		for (const value of [
			"`freesound`",
			"`wikimedia_audio`",
			"`pronunciation`",
			"`shortest`",
			"`commercial`",
		]) {
			expect(text).toContain(value);
		}
	});

	it("never prints a missing value", () => {
		expect(text).not.toMatch(/undefined|null|\[object/);
	});
});
