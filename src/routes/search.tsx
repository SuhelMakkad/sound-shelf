import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "#/components/feedback/empty-state";
import { ErrorState } from "#/components/feedback/error-state";
import { AnimatedNumber } from "#/components/motion/animated-number";
import { FadeIn, useArrivedAfterWait } from "#/components/motion/fade-in";
import { Button } from "#/components/ui/button";
import {
	PlayAllButton,
	TrackList,
} from "#/features/audio/components/track-list";
import { audioQueries } from "#/features/audio/queries";
import { QuickSearches } from "#/features/discover/components/quick-searches";
import { TopicGrid } from "#/features/discover/components/topic-grid";
import { SearchFilters } from "#/features/search/components/search-filters";
import { SearchResultsSkeleton } from "#/features/search/components/search-skeleton";
import { useSearchTracking } from "#/features/search/use-search-tracking";
import { distance } from "#/lib/motion";
import {
	type Audio,
	type AudioSearch,
	countActiveFilters,
	MAX_RESULTS,
	parseAudioSearch,
	reachedResultCap,
} from "#/lib/openverse";
import { pageHead, searchPath } from "#/lib/seo";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/search")({
	validateSearch: (raw): AudioSearch => parseAudioSearch(raw),
	head: ({ match }) => searchHead(match.search),
	component: SearchPage,
});

/**
 * Search results are endless, change daily and load in the browser, so no
 * search is offered to search engines: `noindex, follow` keeps them out of
 * results while crawlers still follow the tracks they list.
 */
function searchHead(search: AudioSearch) {
	return pageHead({
		title: search.q ? `“${search.q}” · Sound Shelf` : "Search · Sound Shelf",
		description: search.q
			? `Free “${search.q}” songs, sound effects and recordings, openly licensed and ready to reuse.`
			: "Search millions of free, openly licensed songs, sound effects and recordings.",
		path: searchPath(search),
		index: "noindex",
	});
}

function uniqueById(tracks: Audio[]) {
	const seen = new Set<string>();

	return tracks.filter((track) => {
		if (seen.has(track.id)) return false;

		seen.add(track.id);
		return true;
	});
}

function SearchPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const isIdle = !search.q && countActiveFilters(search) === 0;

	if (isIdle) return <SearchIdle />;

	return (
		<div className="page pt-8 sm:pt-10">
			<header className="mb-6 flex flex-col gap-4">
				<h1 className="font-display text-3xl font-semibold tracking-tight text-balance wrap-anywhere sm:text-4xl">
					{search.q ? (
						<>
							Results for <span className="text-primary">“{search.q}”</span>
						</>
					) : (
						"Browse"
					)}
				</h1>

				<SearchFilters
					search={search}
					onChange={(patch) =>
						navigate({ search: (previous) => ({ ...previous, ...patch }) })
					}
					onClear={() =>
						navigate({ search: (previous) => ({ q: previous.q }) })
					}
				/>
			</header>

			<SearchResults search={search} />
		</div>
	);
}

function SearchResults({ search }: { search: AudioSearch }) {
	const navigate = Route.useNavigate();
	const query = useInfiniteQuery({
		...audioQueries.search(search),
		// Keep the previous results on screen while a new filter loads.
		placeholderData: keepPreviousData,
	});

	const tracks = useMemo(
		() => uniqueById(query.data?.pages.flatMap((page) => page.results) ?? []),
		[query.data],
	);
	const context = search.q ? `Search · ${search.q}` : "Search results";
	// Results that loaded while the user watched fade in; cached ones don't.
	const reveal = useArrivedAfterWait(query.isPending);
	// The batch the user asked for with "Load more". Forgotten as soon as
	// the search changes, so returning to a cached search shows it still.
	const searchKey = JSON.stringify(search);
	const [appended, setAppended] = useState<{ key: string; from: number }>();
	if (appended && appended.key !== searchKey) setAppended(undefined);
	const enterFrom = appended?.key === searchKey ? appended.from : undefined;
	// Rows from the previous search stand in while a new one loads.
	const isStandIn = query.isPlaceholderData;
	const isUpdating =
		isStandIn || (query.isRefetching && !query.isFetchingNextPage);

	useSearchTracking(
		search,
		isStandIn ? undefined : query.data?.pages[0]?.result_count,
	);

	if (query.isPending) return <SearchResultsSkeleton />;

	if (query.isError && tracks.length === 0) {
		return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
	}

	if (tracks.length === 0) {
		return (
			<FadeIn enabled={reveal} rise={distance.row}>
				<EmptyState
					icon={SearchX}
					title={
						search.q
							? `No sounds found for “${search.q}”`
							: "No sounds match these filters"
					}
					description="Try a broader word, check the spelling, or remove a filter."
					action={
						countActiveFilters(search) > 0 && (
							<Button
								variant="outline"
								onClick={() => navigate({ search: { q: search.q } })}
							>
								Clear filters
							</Button>
						)
					}
				/>
			</FadeIn>
		);
	}

	const reachedCap =
		!query.hasNextPage && reachedResultCap(query.data?.pages ?? []);

	return (
		<FadeIn enabled={reveal}>
			<section aria-label="Results" aria-busy={isUpdating}>
				<div className="mb-3 flex items-center justify-between gap-4">
					<p
						className="flex items-center gap-2 text-sm text-muted-foreground"
						aria-live="polite"
					>
						{isUpdating && <Loader2 className="size-4 animate-spin" />}
						Showing <AnimatedNumber value={tracks.length} /> tracks
					</p>
					<PlayAllButton
						tracks={tracks}
						context={context}
						disabled={isStandIn}
					/>
				</div>

				{/* Stand-in rows are inert so nothing plays under the new search's label. */}
				<div
					inert={isStandIn}
					className={cn(
						"transition-opacity duration-180 ease-out motion-reduce:duration-80",
						isUpdating && "opacity-50 duration-120",
					)}
				>
					<TrackList tracks={tracks} context={context} enterFrom={enterFrom} />
				</div>

				<div className="mt-8 flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
					{query.isFetchNextPageError ? (
						<ErrorState
							error={query.error}
							onRetry={() => query.fetchNextPage()}
							title="Couldn't load more"
							className="w-full py-8"
						/>
					) : query.hasNextPage ? (
						<Button
							variant="outline"
							className="rounded-full px-6"
							disabled={query.isFetchingNextPage}
							onClick={() => {
								setAppended({ key: searchKey, from: tracks.length });
								query.fetchNextPage();
							}}
						>
							{query.isFetchingNextPage && <Loader2 className="animate-spin" />}
							Load 20 more
						</Button>
					) : reachedCap ? (
						<p className="max-w-md text-pretty">
							Openverse shows up to {MAX_RESULTS} results per search. Refine
							your words or add a filter to explore further.
						</p>
					) : (
						<p>That's everything for this search.</p>
					)}
				</div>
			</section>
		</FadeIn>
	);
}

function SearchIdle() {
	return (
		<div className="page flex flex-col gap-10 pt-10">
			<header>
				<h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
					Search the open sound library
				</h1>
				<p className="mt-2 text-muted-foreground">
					Type in the search bar above, or start from one of these.
				</p>
				<QuickSearches className="mt-5" />
			</header>
			<TopicGrid />
		</div>
	);
}
