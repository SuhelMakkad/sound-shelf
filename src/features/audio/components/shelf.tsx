import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { SkeletonText } from "#/components/feedback/skeleton-text";
import { Button } from "#/components/ui/button";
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

/** A horizontally scrolling row of track cards. */
export function Shelf({
	title,
	description,
	tracks,
	context,
	actions,
}: ShelfProps) {
	const scroller = useRef<HTMLDivElement>(null);

	function scrollBy(direction: 1 | -1) {
		const element = scroller.current;
		if (!element) return;

		element.scrollBy({
			left: direction * element.clientWidth * 0.8,
			behavior: "smooth",
		});
	}

	return (
		<section aria-label={title}>
			<ShelfHeader title={title} description={description}>
				{actions}
				<div className="hidden gap-1 md:flex">
					<Button
						variant="ghost"
						size="icon-sm"
						className="rounded-full"
						aria-label="Scroll left"
						onClick={() => scrollBy(-1)}
					>
						<ChevronLeft />
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						className="rounded-full"
						aria-label="Scroll right"
						onClick={() => scrollBy(1)}
					>
						<ChevronRight />
					</Button>
				</div>
			</ShelfHeader>

			<div
				ref={scroller}
				className="scroll-row -mx-4 flex gap-4 overflow-x-auto px-4 pt-1 pb-3"
			>
				{tracks.map((track, index) => (
					<TrackCard
						key={track.id}
						track={track}
						index={index}
						queue={tracks}
						context={context}
					/>
				))}
			</div>
		</section>
	);
}

export function ShelfHeader({
	title,
	description,
	children,
}: {
	title: string;
	description?: string;
	children?: ReactNode;
}) {
	return (
		<header className="mb-4 flex items-end justify-between gap-4">
			<div className="min-w-0">
				<h2 className="font-display text-2xl font-semibold tracking-tight">
					{title}
				</h2>
				{description && (
					<p className="mt-1 text-sm text-muted-foreground">{description}</p>
				)}
			</div>
			<div className="flex shrink-0 items-center gap-2">{children}</div>
		</header>
	);
}

export function ShelfSkeleton({
	title,
	description,
}: {
	title: string;
	description?: string;
}) {
	return (
		<section aria-label={title} aria-busy>
			<ShelfHeader title={title} description={description} />
			<div className="-mx-4 flex gap-4 overflow-hidden px-4 pt-1 pb-3">
				{Array.from({ length: 6 }, (_, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
					<div key={index} className="w-36 shrink-0 sm:w-44">
						<Skeleton className="aspect-square w-full rounded-xl" />
						<SkeletonText className="mt-2.5 w-4/5" />
						<SkeletonText className="h-4 w-1/2" />
					</div>
				))}
			</div>
		</section>
	);
}
