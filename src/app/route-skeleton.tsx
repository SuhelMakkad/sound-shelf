import { useHydrated, useMatch } from "@tanstack/react-router";
import type { ComponentType } from "react";
import type { ShellRoute } from "#/app/shell-check";
import { PagePending } from "#/components/feedback/page-pending";
import { TrackPageSkeleton } from "#/features/audio/components/track-page-skeleton";
import { DiscoverSkeleton } from "#/features/discover/components/discover-skeleton";
import { LibraryPageSkeleton } from "#/features/library/components/library-skeleton";
import { SearchPageSkeleton } from "#/features/search/components/search-skeleton";

/**
 * Each page's loading skeleton, by route id and by the shell route name that
 * `SHELL_SCRIPT` (shell-markers.ts) gives it.
 */
const SKELETONS: Record<string, { shell: ShellRoute; Page: ComponentType }> = {
	"/": { shell: "discover", Page: DiscoverSkeleton },
	"/search": { shell: "search", Page: SearchPageSkeleton },
	"/audio/$id": { shell: "track", Page: TrackPageSkeleton },
	"/library": { shell: "library", Page: LibraryPageSkeleton },
};

/**
 * The router's pending UI for every route.
 *
 * The SPA shell is prerendered once, at "/", and served for every URL, so
 * until hydration this renders identical markup everywhere: every page's
 * skeleton, with CSS showing the one `SHELL_SCRIPT` picked. A deep
 * link therefore paints its own skeleton before JavaScript runs, and React
 * hydrates without a mismatch. Afterwards it renders only the skeleton of
 * the route that is loading.
 */
export function RouteSkeleton() {
	const hydrated = useHydrated();
	const routeId = useMatch({ strict: false, select: (match) => match.routeId });

	if (!hydrated) {
		return Object.values(SKELETONS).map(({ shell, Page }) => (
			<div key={shell} data-shell-skeleton={shell}>
				<Page />
			</div>
		));
	}

	const Page = (routeId && SKELETONS[routeId]?.Page) || PagePending;

	return <Page />;
}
