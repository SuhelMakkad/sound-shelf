import { describe, expect, it } from "vitest";
import { findShellProblem, SHELL_ROUTES } from "../shell-check";

function shellWith(routes: readonly string[]) {
	const skeletons = routes
		.map((route) => `<div data-shell-skeleton="${route}"></div>`)
		.join("");

	return `<!DOCTYPE html><html><body><main id="main">${skeletons}</main></body></html>`;
}

describe("findShellProblem", () => {
	it("accepts a shell with every page's skeleton", () => {
		expect(findShellProblem(shellWith(SHELL_ROUTES))).toBeNull();
	});

	it("rejects a shell that rendered a page instead", () => {
		const page =
			'<!DOCTYPE html><html><body><main id="main"><h1>Find a sound. Press play.</h1></main></body></html>';

		expect(findShellProblem(page)).toMatch(
			"lacks the skeletons for discover, search, track, library",
		);
	});

	it("names a single missing skeleton", () => {
		const html = shellWith(SHELL_ROUTES.filter((route) => route !== "track"));

		expect(findShellProblem(html)).toMatch("lacks the skeletons for track.");
	});
});
