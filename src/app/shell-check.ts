/**
 * The pages whose skeletons the prerendered shell carries, by the name
 * `SHELL_SCRIPT` (shell-markers.ts) tags <html> with.
 */
export const SHELL_ROUTES = ["discover", "search", "track", "library"] as const;

export type ShellRoute = (typeof SHELL_ROUTES)[number];

/**
 * Checks a built index.html. The shell must render the root route alone, so
 * that `RouteSkeleton` fills the page with every page's skeleton: that markup
 * is the same at every URL, which is what lets a deep link hydrate. A shell
 * that rendered a page instead fails to hydrate everywhere else.
 *
 * Returns what is wrong, or null for a good shell.
 */
export function findShellProblem(html: string): string | null {
	const missing = SHELL_ROUTES.filter(
		(route) => !html.includes(`data-shell-skeleton="${route}"`),
	);

	if (missing.length === 0) return null;

	return `The prerendered SPA shell lacks the skeletons for ${missing.join(", ")}. It probably rendered a page instead of the root route alone, so deep links would fail to hydrate.`;
}
