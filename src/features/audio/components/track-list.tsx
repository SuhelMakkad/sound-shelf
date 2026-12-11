import { Play } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { SkeletonText } from "#/components/feedback/skeleton-text";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { player } from "#/features/player/engine";
import { duration, ease, stagger, transition } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";
import type { Audio } from "#/lib/openverse";
import { cn } from "#/lib/utils";
import { type RowExit, TrackRow } from "./track-row";

interface TrackListProps {
	tracks: Audio[];
	/** Where the queue came from when played from this list, e.g. "Search · rain". */
	context: string | null;
	className?: string;
	/**
	 * Index of the first row of a batch the user just asked for ("Load
	 * more"). Its first few rows rise in; nothing else in the list moves.
	 */
	enterFrom?: number;
	/**
	 * Rows fade, then fold away, when they leave the list. For the user's own
	 * lists, where a row leaves because of something they just did.
	 */
	animateRemovals?: boolean;
	/** Called with a row's element when the user unlikes its track there. */
	onRowUnliked?: (row: HTMLLIElement) => void;
}

/** The row fades first, then its height folds so the rows below slide up. */
const ROW_EXIT: RowExit = {
	opacity: 0,
	height: 0,
	paddingTop: 0,
	paddingBottom: 0,
	transition: {
		opacity: { duration: duration.fast, ease: ease.in },
		default: { duration: 0.2, delay: 0.08, ease: ease.out },
	},
};

/** Reduced motion: a quick fade, then the list closes the gap at once. */
const ROW_EXIT_REDUCED: RowExit = {
	opacity: 0,
	transition: transition.reducedFade,
};

export function TrackList({
	tracks,
	context,
	className,
	enterFrom,
	animateRemovals = false,
	onRowUnliked,
}: TrackListProps) {
	const { reduced } = useMotionPolicy();
	const exit = animateRemovals
		? reduced
			? ROW_EXIT_REDUCED
			: ROW_EXIT
		: undefined;

	const rows = tracks.map((track, index) => {
		const offset = enterFrom === undefined ? -1 : index - enterFrom;

		return (
			<TrackRow
				key={track.id}
				track={track}
				index={index}
				queue={tracks}
				context={context}
				enterIndex={offset >= 0 && offset < stagger.limit ? offset : undefined}
				exit={exit}
				onUnliked={onRowUnliked}
			/>
		);
	});

	return (
		<ol
			className={cn(
				"@container flex flex-col divide-y divide-border/70 overflow-hidden rounded-2xl border bg-card/45",
				className,
			)}
		>
			{animateRemovals ? (
				<AnimatePresence initial={false}>{rows}</AnimatePresence>
			) : (
				rows
			)}
		</ol>
	);
}

export function PlayAllButton({
	tracks,
	context,
	disabled = false,
	className,
}: {
	tracks: Audio[];
	context: string | null;
	disabled?: boolean;
	className?: string;
}) {
	return (
		<Button
			type="button"
			className={cn("rounded-full", className)}
			disabled={disabled || !tracks.some((track) => track.url)}
			onClick={() => player.playQueue(tracks, 0, { context })}
		>
			<Play className="fill-current" /> Play all
		</Button>
	);
}

// Varied widths read as text rather than a grid of identical bars.
const TITLE_WIDTHS = ["w-3/5", "w-2/5", "w-1/2", "w-[45%]", "w-[55%]", "w-1/3"];
const META_WIDTHS = ["w-1/3", "w-1/4", "w-2/5", "w-[30%]", "w-1/5", "w-[35%]"];

/** Mirrors `TrackRow` box for box, so loaded rows replace it in place. */
export function TrackListSkeleton({
	rows = 8,
	className,
}: {
	rows?: number;
	className?: string;
}) {
	return (
		<output
			aria-label="Loading tracks"
			className={cn(
				"@container flex flex-col divide-y divide-border/70 overflow-hidden rounded-2xl border bg-card/45",
				className,
			)}
		>
			{Array.from({ length: rows }, (_, index) => (
				<div
					// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
					key={index}
					className="track-row"
				>
					<div className="flex items-center gap-4">
						<Skeleton className="hidden size-9 rounded-full @min-[48rem]:block" />
						<Skeleton className="size-12 rounded-lg" />
					</div>

					<div className="min-w-0">
						<SkeletonText
							className={cn("h-6", TITLE_WIDTHS[index % TITLE_WIDTHS.length])}
						/>
						<SkeletonText
							className={cn("h-5", META_WIDTHS[index % META_WIDTHS.length])}
						/>
					</div>

					<SkeletonText className="hidden w-20 @min-[48rem]:flex" />
					<Skeleton className="hidden h-6 w-16 rounded-full @min-[38rem]:block" />
					<SkeletonText className="hidden w-12 @min-[30rem]:flex" />
					<span className="size-9" />
				</div>
			))}
		</output>
	);
}

/** The "Showing N tracks · Play all" bar above a list. */
export function TrackListToolbarSkeleton({
	summary = true,
	className,
}: {
	summary?: boolean;
	className?: string;
}) {
	return (
		<div
			aria-hidden="true"
			className={cn(
				"mb-3 flex items-center gap-4",
				summary ? "justify-between" : "justify-end",
				className,
			)}
		>
			{summary && <SkeletonText className="w-32" />}
			<Skeleton className="h-9 w-[6.5rem] rounded-full" />
		</div>
	);
}
