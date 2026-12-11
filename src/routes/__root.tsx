import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Outlet,
	Scripts,
} from "@tanstack/react-router";
import { lazy, type ReactNode, Suspense } from "react";
import { APP_SCROLL_ID } from "#/app/app-scroll";
import { PageTransition } from "#/app/page-transition";
import { SHELL_SCRIPT } from "#/app/shell-markers";
import { AppFooter } from "#/components/layout/app-footer";
import { AppHeader } from "#/components/layout/app-header";
import { RateLimitBanner } from "#/components/layout/rate-limit-banner";
import { ScrollArea } from "#/components/ui/scroll-area";
import { Toaster } from "#/components/ui/sonner";
import { PlayerBar } from "#/features/player/components/player-bar";
import { THEME_INIT_SCRIPT } from "#/features/theme/theme";
import {
	GA_MEASUREMENT_ID,
	gtagInitScript,
	gtagScriptUrl,
} from "#/lib/analytics";
import appCss from "../styles.css?url";

interface RouterContext {
	queryClient: QueryClient;
}

// Sans throughout: Bricolage Grotesque gives headings some character, Manrope
// keeps body text and controls calm and legible.
const FONTS_URL =
	"https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600..800&family=Manrope:wght@400..800&display=swap";

const Devtools = import.meta.env.DEV
	? lazy(() => import("#/app/devtools"))
	: () => null;

export const Route = createRootRouteWithContext<RouterContext>()({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1, viewport-fit=cover",
			},
			{ title: "Sound Shelf · Free music, sounds and recordings" },
			{
				name: "description",
				content:
					"Browse and listen to millions of openly licensed songs, sound effects and recordings from Openverse.",
			},
			{ name: "theme-color", content: "#1d1a17" },
		],
		links: [
			{ rel: "preconnect", href: "https://fonts.googleapis.com" },
			{
				rel: "preconnect",
				href: "https://fonts.gstatic.com",
				crossOrigin: "anonymous",
			},
			{ rel: "stylesheet", href: FONTS_URL },
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
			{ rel: "preconnect", href: "https://api.openverse.org" },
		],
	}),
	shellComponent: RootDocument,
	component: RootLayout,
});

/** The prerendered SPA shell. Dark is the default until the theme script runs. */
function RootDocument({ children }: { children: ReactNode }) {
	return (
		<html lang="en" className="dark" suppressHydrationWarning>
			<head>
				{/* biome-ignore lint/security/noDangerouslySetInnerHtml: static theme bootstrap */}
				<script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
				{/* biome-ignore lint/security/noDangerouslySetInnerHtml: static shell bootstrap */}
				<script dangerouslySetInnerHTML={{ __html: SHELL_SCRIPT }} />
				{GA_MEASUREMENT_ID && <GoogleAnalytics id={GA_MEASUREMENT_ID} />}
				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}

/** gtag.js, set up before it loads (see lib/analytics/gtag.ts). */
function GoogleAnalytics({ id }: { id: string }) {
	return (
		<>
			<script
				// biome-ignore lint/security/noDangerouslySetInnerHtml: static gtag bootstrap
				dangerouslySetInnerHTML={{
					__html: gtagInitScript(id),
				}}
			/>
			<script async src={gtagScriptUrl(id)} />
		</>
	);
}

function RootLayout() {
	return (
		<>
			{/* Before the scroll area, so it stays the first tab stop. */}
			<a
				href="#main"
				className="sr-only z-50 rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
			>
				Skip to content
			</a>

			{/* The page scrolls here rather than in the window, so its scrollbar
			    matches the theme. The header sticks to its top and the player
			    bar docks over its bottom (see .app-scroll in styles.css). */}
			<ScrollArea
				className="app-scroll h-dvh"
				viewportProps={{
					id: APP_SCROLL_ID,
					"data-scroll-restoration-id": APP_SCROLL_ID,
				}}
			>
				{/* A column at least one screen tall: the footer sits at the bottom
				    even when a page is short, and the player bar's spacer keeps it
				    visible. */}
				<div className="flex min-h-dvh flex-col">
					<AppHeader />
					<RateLimitBanner />

					<main id="main" className="flex-1 pb-12">
						<PageTransition>
							<Outlet />
						</PageTransition>
					</main>

					<AppFooter />
					<PlayerBar />
				</div>
			</ScrollArea>

			<Toaster position="top-center" />

			<Suspense>
				<Devtools />
			</Suspense>
		</>
	);
}
