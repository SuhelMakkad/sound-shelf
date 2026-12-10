import { SkeletonText } from "#/components/feedback/skeleton-text";
import { Skeleton } from "#/components/ui/skeleton";
import { TrackListSkeleton } from "./track-list";

/**
 * Shown while a track that is not cached yet loads. Mirrors the track page
 * (`routes/audio.$id.tsx`) section by section: hero, waveform, related list
 * and license panel.
 */
export function TrackPageSkeleton() {
	return (
		<div className="ambient-glow">
			<output aria-label="Loading track" className="page block pt-6">
				<Skeleton className="h-8 w-24 rounded-full" />

				<div className="mt-4 grid items-end gap-6 sm:grid-cols-[minmax(0,220px)_1fr] md:grid-cols-[minmax(0,260px)_1fr] md:gap-10">
					<Skeleton className="aspect-square w-full max-w-60 rounded-2xl sm:max-w-none" />

					<div className="min-w-0">
						<SkeletonText className="h-4 w-40" />
						<SkeletonText className="mt-2 h-[2.34375rem] w-4/5 sm:h-[3.75rem]" />
						<SkeletonText className="mt-3 h-6 w-1/3" />
						<SkeletonText className="mt-3 h-6 w-48" />

						<div className="mt-6 flex flex-wrap items-center gap-2">
							<Skeleton className="h-10 w-28 rounded-full" />
							<Skeleton className="size-10 rounded-full" />
							<Skeleton className="h-9 w-48 rounded-full" />
						</div>
					</div>
				</div>

				<div className="mt-10">
					<Skeleton className="h-16 w-full rounded-lg" />
					<div className="mt-2 flex justify-between">
						<SkeletonText className="h-4 w-8" />
						<SkeletonText className="h-4 w-8" />
					</div>
				</div>

				<div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
					<div className="min-w-0">
						<SkeletonText className="mb-3 h-8 w-56" />
						<TrackListSkeleton rows={10} />
					</div>

					<LicensePanelSkeleton />
				</div>
			</output>
		</div>
	);
}

function LicensePanelSkeleton() {
	return (
		<div className="h-fit rounded-2xl border bg-card p-5">
			<SkeletonText className="h-4 w-16" />
			<SkeletonText className="mt-2 h-7 w-32" />
			<SkeletonText className="mt-1 w-full" />
			<SkeletonText className="w-2/3" />

			<Skeleton className="mt-4 h-[5.5rem] w-full rounded-xl" />

			<div className="mt-4 flex gap-2">
				<Skeleton className="h-9 w-40 rounded-full" />
				<Skeleton className="h-9 w-32 rounded-full" />
			</div>
		</div>
	);
}
