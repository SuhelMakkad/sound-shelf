import { SkeletonText } from "#/components/feedback/skeleton-text";
import { Skeleton } from "#/components/ui/skeleton";
import { ShelfSkeleton } from "#/features/audio/components/shelf";
import { RECENTLY_PLAYED_SHELF, TOPICS } from "../content";

/** Part of the shared HTML shell. Only the browser knows today's mix and history. */
export function DiscoverSkeleton() {
	return (
		<output aria-label="Loading" className="page discover">
			<div className="discover-hero">
				<div className="hero-content">
					<Skeleton className="h-[1em] w-[90%] bg-white/10" />
					<Skeleton className="mt-4 h-11 w-4/5 bg-white/10 sm:h-13" />
					<Skeleton className="mt-6 h-14 w-full rounded-3xl bg-white/15 sm:mt-7 sm:h-[3.875rem]" />
					<Skeleton className="mt-4 h-8 w-3/4 rounded-full bg-white/10" />
				</div>
			</div>
			<div>
				<SkeletonText className="mb-4 h-8 w-56 sm:h-9" />
				<div className="shelf-row overflow-hidden">
					{TOPICS.map(({ title }) => (
						<Skeleton key={title} className="topic-card rounded-2xl" />
					))}
				</div>
			</div>
			<ShelfSkeleton />
			<div data-history-skeleton>
				<ShelfSkeleton {...RECENTLY_PLAYED_SHELF} />
			</div>
		</output>
	);
}
