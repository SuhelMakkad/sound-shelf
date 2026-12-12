import { createRouter } from "@tanstack/react-router";
import { trackPageViews, trackRouteException } from "#/app/analytics";
import { AppProviders } from "#/app/app-providers";
import { APP_SCROLL_SELECTOR } from "#/app/app-scroll";
import { createAppQueryClient } from "#/app/query-client";
import { RouteSkeleton } from "#/app/route-skeleton";
import { NotFound } from "#/components/feedback/not-found";
import { RouteError } from "#/components/feedback/route-error";
import { routeTree } from "./route-tree.gen";

export function getRouter() {
	const queryClient = createAppQueryClient();

	const router = createRouter({
		routeTree,
		context: { queryClient },
		scrollRestoration: true,
		// The page scrolls inside the app's scroll area: send it back to the
		// top on navigation, as the window would be.
		scrollToTopSelectors: [APP_SCROLL_SELECTOR],
		// No hover preloading: every speculative request spends the anonymous
		// API budget. Loaders read the query cache, which lists already seed.
		defaultPreload: false,
		// One pending component for all routes keeps the prerendered shell and
		// the first client render identical (see RouteSkeleton).
		defaultPendingComponent: RouteSkeleton,
		defaultPendingMs: 150,
		defaultErrorComponent: RouteError,
		defaultOnCatch: trackRouteException,
		defaultNotFoundComponent: () => <NotFound />,
		Wrap: ({ children }) => (
			<AppProviders queryClient={queryClient}>{children}</AppProviders>
		),
	});

	// Before the first load, so the landing page's view is never missed. The
	// server only renders the shell and has no page views.
	if (typeof window !== "undefined") trackPageViews(router);

	return router;
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
