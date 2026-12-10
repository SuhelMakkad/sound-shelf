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
		<output aria-label="Loading library" className="page block pt-8 sm:pt-10">
			<div className="mb-6">
				<SkeletonText className="h-9 w-52 sm:h-10" />
				<SkeletonText className="mt-1 w-full max-w-sm" />
			</div>

			<div className="mb-6 flex gap-2">
				<Skeleton className="h-10 w-28 rounded-full" />
				<Skeleton className="h-10 w-48 rounded-full" />
			</div>

			<LibraryTracksSkeleton />
		</output>
	);
}
