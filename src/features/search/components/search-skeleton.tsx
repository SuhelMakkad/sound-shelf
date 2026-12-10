import { SkeletonText } from "#/components/feedback/skeleton-text";
import { Skeleton } from "#/components/ui/skeleton";
import {
	TrackListSkeleton,
	TrackListToolbarSkeleton,
} from "#/features/audio/components/track-list";
import { cn } from "#/lib/utils";

/** Source, Type, Duration and Usage triggers, at their rendered widths. */
const FILTER_WIDTHS = [
	"w-[5.75rem]",
	"w-[4.75rem]",
	"w-[6.25rem]",
	"w-[5.5rem]",
];

export function SearchFiltersSkeleton() {
	return (
		<div aria-hidden="true" className="flex flex-wrap items-center gap-2">
			{FILTER_WIDTHS.map((width) => (
				<Skeleton key={width} className={cn("h-8 rounded-full", width)} />
			))}
		</div>
	);
}

/** The results area: summary bar plus a page of rows. */
export function SearchResultsSkeleton() {
	return (
		<div>
			<TrackListToolbarSkeleton />
			<TrackListSkeleton rows={10} />
		</div>
	);
}

/** The whole search page, for when the route itself is still loading. */
export function SearchPageSkeleton() {
	return (
		<output aria-label="Loading search" className="page block pt-8 sm:pt-10">
			<div className="mb-6 flex flex-col gap-4">
				<SkeletonText className="h-9 w-2/3 max-w-md sm:h-10" />
				<SearchFiltersSkeleton />
			</div>

			<SearchResultsSkeleton />
		</output>
	);
}
