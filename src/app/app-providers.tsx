import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LazyMotion, MotionConfig } from "motion/react";
import { type ReactNode, useEffect } from "react";
import { startPlayerAnalytics, startRateLimitAnalytics } from "#/app/analytics";
import { useAppScrollKeys } from "#/app/app-scroll";
import { syncHistoryMarker } from "#/app/shell-markers";
import { TooltipProvider } from "#/components/ui/tooltip";
import { audioCachePersistence } from "#/features/audio/cache-policy";
import { audioQueries } from "#/features/audio/queries";
import { library } from "#/features/library/store";
import { player } from "#/features/player/engine";
import { usePlayerHotkeys } from "#/features/player/hooks";
import { useThemeHydration } from "#/features/theme/theme";
import { loadMotionFeatures } from "#/lib/motion-policy";
import { persistQueryCache } from "#/lib/query-persistence";

/**
 * Wires features together once per app: browser-only state is hydrated after
 * React has hydrated the prerendered shell, so the first render matches it.
 */
function useAppBootstrap(queryClient: QueryClient) {
	useThemeHydration();
	usePlayerHotkeys();
	// After the player's hotkeys: both listen on the window, and Space should
	// scroll the page only when it hasn't toggled playback.
	useAppScrollKeys();

	useEffect(
		() => persistQueryCache(queryClient, audioCachePersistence),
		[queryClient],
	);

	useEffect(() => library.hydrate(), []);
	useEffect(() => syncHistoryMarker(), []);
	useEffect(() => startPlayerAnalytics(), []);
	useEffect(() => startRateLimitAnalytics(), []);

	useEffect(() => {
		player.hydrate();

		// Media URLs can expire: let the player force-refresh a track's metadata,
		// and update saved copies so the library does not replay a dead URL.
		player.setTrackResolver(async (track) => {
			const fresh = await queryClient.fetchQuery({
				...audioQueries.detail(track.id),
				staleTime: 0,
			});

			library.refreshTrack(fresh);

			return fresh;
		});

		const stopRecording = player.onTrackStart((track) =>
			library.recordPlay(track),
		);

		return () => {
			stopRecording();
			player.setTrackResolver(null);
		};
	}, [queryClient]);
}

export function AppProviders({
	queryClient,
	children,
}: {
	queryClient: QueryClient;
	children: ReactNode;
}) {
	useAppBootstrap(queryClient);

	return (
		<QueryClientProvider client={queryClient}>
			{/* Strict: only the lightweight `m` components, never `motion`.
			    Reduced motion drops movement and scaling here; effects shorten
			    their fades through useMotionPolicy. */}
			<LazyMotion features={loadMotionFeatures} strict>
				<MotionConfig reducedMotion="user">
					<TooltipProvider delayDuration={400}>{children}</TooltipProvider>
				</MotionConfig>
			</LazyMotion>
		</QueryClientProvider>
	);
}
