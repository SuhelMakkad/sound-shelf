import type { ReactNode } from "react";
import { SkeletonText } from "#/components/feedback/skeleton-text";
import { Carousel } from "#/components/ui/carousel";
import { Skeleton } from "#/components/ui/skeleton";
import type { Audio } from "#/lib/openverse";
import { TrackCard } from "./track-card";

interface ShelfProps {
	title: string;
	description?: string;
	tracks: Audio[];
	context: string;
	actions?: ReactNode;
}

export function Shelf({ tracks, context, ...header }: ShelfProps) {
	return (
		<Carousel {...header}>
			{tracks.map((track, index) => (
				<TrackCard
					key={track.id}
					track={track}
					index={index}
					queue={tracks}
					context={context}
				/>
			))}
		</Carousel>
	);
}

export function ShelfSkeleton({
	title,
	description,
}: Pick<Partial<ShelfProps>, "title" | "description">) {
	return (
		<section aria-label={title ?? "Loading shelf"} aria-busy>
			<div className="mb-4 flex min-h-8 flex-wrap items-center gap-x-4 sm:min-h-9">
				{title ? (
					<h2 className="shelf-title">{title}</h2>
				) : (
					<SkeletonText className="h-8 w-48" />
				)}
				{description && (
					<p className="text-sm text-muted-foreground max-sm:sr-only">
						{description}
					</p>
				)}
			</div>
			<div className="shelf-row overflow-hidden">
				{Array.from({ length: 6 }, (_, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
					<div key={index}>
						<Skeleton className="aspect-square w-full rounded-xl" />
						<SkeletonText className="mt-2.5 w-4/5" />
						<SkeletonText className="h-4 w-1/2" />
					</div>
				))}
			</div>
		</section>
	);
}
