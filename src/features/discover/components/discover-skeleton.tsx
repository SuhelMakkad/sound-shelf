import { SkeletonText } from "#/components/feedback/skeleton-text";
import { Skeleton } from "#/components/ui/skeleton";
import { ShelfSkeleton } from "#/features/audio/components/shelf";
import { QUICK_SEARCHES, RECENTLY_PLAYED_SHELF, TOPICS } from "../content";

/** Topic cards: icon tile, name and one line of description. */
export function TopicGridSkeleton() {
	return (
		<div
			aria-hidden="true"
			className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
		>
			{TOPICS.map((topic) => (
				<div
					key={topic.title}
					className="flex items-center gap-4 rounded-2xl border bg-card p-4"
				>
					<Skeleton className="size-12 shrink-0 rounded-xl" />
					<div className="min-w-0 flex-1">
						<SkeletonText className="h-6 w-1/3" />
						<SkeletonText className="w-3/4" />
					</div>
				</div>
			))}
		</div>
	);
}

/**
 * The Discover page, for when the route itself is still loading. It is part
 * of the prerendered shell, so nothing here may depend on the date or on
 * storage: the featured shelf's daily title is a placeholder, and CSS shows
 * the history shelf only where there is history (see shell-markers.ts).
 */
export function DiscoverSkeleton() {
	return (
		<div className="ambient-glow">
			<output
				aria-label="Loading"
				className="page flex flex-col gap-14 pt-12 sm:pt-20"
			>
				<div className="mx-auto flex w-full max-w-3xl flex-col items-center">
					<SkeletonText className="mb-4 h-4 w-64" />
					<SkeletonText className="h-[2.3625rem] w-4/5 sm:h-[3.9375rem]" />
					<SkeletonText className="h-[2.3625rem] w-1/2 sm:hidden" />
					<SkeletonText className="mt-4 h-6 w-full max-w-xl sm:h-7" />
					<SkeletonText className="h-6 w-2/3 sm:h-7" />

					<Skeleton className="mt-8 h-14 w-full rounded-full" />

					<div className="mt-5 flex flex-wrap justify-center gap-2 text-sm">
						{QUICK_SEARCHES.map((label) => (
							// Sized like the real pill: label width plus its padding.
							<Skeleton
								key={label}
								className="h-9 rounded-full"
								style={{ width: `calc(${label.length}ch + 2rem)` }}
							/>
						))}
					</div>
				</div>

				<div data-history-skeleton>
					<ShelfSkeleton
						title={RECENTLY_PLAYED_SHELF.title}
						description={RECENTLY_PLAYED_SHELF.description}
					/>
				</div>

				<ShelfSkeleton />

				<div>
					<SkeletonText className="mb-1 h-8 w-32" />
					<SkeletonText className="mb-5 w-72" />
					<TopicGridSkeleton />
				</div>
			</output>
		</div>
	);
}
