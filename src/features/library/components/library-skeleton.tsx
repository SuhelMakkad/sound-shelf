import { SkeletonText } from "#/components/feedback/skeleton-text";
import { Skeleton } from "#/components/ui/skeleton";
import {
	TrackListSkeleton,
	TrackListToolbarSkeleton,
} from "#/features/audio/components/track-list";

/** A saved list while the library is read from this device. */
export function LibraryTracksSkeleton() {
	return (
		<div>
			<TrackListToolbarSkeleton summary={false} />
			<TrackListSkeleton rows={6} />
		</div>
	);
}

/** The whole library page, for when the route itself is still loading. */
export function LibraryPageSkeleton() {
	return (
		<output aria-label="Loading library" className="page inner-page block">
			<div className="page-banner library-banner mb-6">
				<SkeletonText className="h-10 w-52 sm:h-12" />
				<SkeletonText className="mt-3 h-10 w-full max-w-sm sm:h-12" />
			</div>

			<div className="mb-6 flex gap-2">
				<Skeleton className="h-10 w-28 rounded-full" />
				<Skeleton className="h-10 w-48 rounded-full" />
			</div>

			<LibraryTracksSkeleton />
		</output>
	);
}
