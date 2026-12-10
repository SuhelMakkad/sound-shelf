import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { SkeletonText } from "#/components/feedback/skeleton-text";
import { Button } from "#/components/ui/button";
import { ScrollArea } from "#/components/ui/scroll-area";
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

		const reduce = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;

		element.scrollBy({
			left: direction * element.clientWidth * 0.8,
			behavior: reduce ? "auto" : "smooth",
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

			{/* Bleeds into the page margin so cards scroll out to the edge. */}
			<ScrollArea
				orientation="horizontal"
				className="-mx-4"
				viewportProps={{
					ref: scroller,
					className: "snap-x snap-mandatory overscroll-x-contain",
				}}
			>
				{/* The bottom padding leaves room for the scrollbar. */}
				<div className="flex w-max gap-4 px-4 pt-1 pb-3 *:snap-start">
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
			</ScrollArea>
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

/** Placeholder lines sized like a shelf's title and description. */
function ShelfHeaderSkeleton() {
	return (
		<div className="mb-4">
			<SkeletonText className="h-8 w-48" />
			<SkeletonText className="mt-1 w-64 max-w-full" />
		</div>
	);
}

/**
 * A loading shelf. Without a title it shows placeholder lines instead, for
 * markup that must not depend on data (the prerendered shell).
 */
export function ShelfSkeleton({
	title,
	description,
}: {
	title?: string;
	description?: string;
}) {
	return (
		<section aria-label={title ?? "Loading shelf"} aria-busy>
			{title ? (
				<ShelfHeader title={title} description={description} />
			) : (
				<ShelfHeaderSkeleton />
			)}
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
