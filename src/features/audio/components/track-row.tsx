import { Link } from "@tanstack/react-router";
import { Loader2, Pause, Play } from "lucide-react";
import type { TargetAndTransition } from "motion/react";
import * as m from "motion/react-m";
import { type CSSProperties, memo, useRef } from "react";
import { Artwork } from "#/components/media/artwork";
import { IconSwap } from "#/components/motion/swap";
import { LikeButton } from "#/features/library/components/like-button";
import { PlayingIndicator } from "#/features/player/components/playing-indicator";
import { player } from "#/features/player/engine";
import { useTrackPlayback } from "#/features/player/hooks";
import { listName } from "#/lib/analytics";
import { stagger } from "#/lib/motion";
import {
	type Audio,
	displayCreator,
	displaySource,
	displayTitle,
	formatDurationMs,
} from "#/lib/openverse";
import { cn } from "#/lib/utils";
import { useTrackLink } from "../track-link";
import { LicenseBadge } from "./license-badge";

interface TrackRowProps {
	track: Audio;
	index: number;
	/** The list the row belongs to; snapshotted as the queue on play. */
	queue: Audio[];
	context: string | null;
}

function ArtworkButton({ track, index, queue, context }: TrackRowProps) {
	const playback = useTrackPlayback(track.id);
	const isActive = playback === "playing" || playback === "loading";
	const title = displayTitle(track);

	return (
		<button
			type="button"
			disabled={!track.url}
			aria-label={isActive ? `Pause ${title}` : `Play ${title}`}
			onClick={() => {
				if (playback) player.toggle();
				else player.playQueue(queue, index, { context });
			}}
			className="group/art relative flex shrink-0 items-center gap-4 rounded-lg outline-none transition-[scale] duration-150 ease-out focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 motion-safe:active:scale-95 motion-safe:active:duration-75"
		>
			<Artwork data-hero="art" track={track} className="size-12 rounded-lg" />

			<span
				data-current={playback !== null}
				className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/35 text-white transition-colors group-hover/art:bg-black/60 @min-[48rem]:static @min-[48rem]:order-first @min-[48rem]:size-9 @min-[48rem]:rounded-full @min-[48rem]:bg-muted @min-[48rem]:text-foreground @min-[48rem]:group-hover/art:bg-primary @min-[48rem]:group-hover/art:text-primary-foreground @min-[48rem]:data-[current=true]:bg-primary/20"
			>
				{/* Only the current row swaps with motion; the rest stay static. */}
				{playback === null ? (
					<Play className="size-4 translate-x-px fill-current" />
				) : (
					<IconSwap id={playback}>
						{playback === "loading" ? (
							<Loader2 className="size-5 animate-spin" />
						) : playback === "playing" ? (
							<>
								<PlayingIndicator className="text-primary group-hover/art:hidden" />
								<Pause className="hidden size-4 fill-current group-hover/art:block" />
							</>
						) : (
							<Play className="size-4 translate-x-px fill-current" />
						)}
					</IconSwap>
				)}
			</span>
		</button>
	);
}

/** How a row leaves a list that animates removals; see `TrackList`. */
export type RowExit = TargetAndTransition;

interface RowMotionProps {
	/** Position within a batch the user just loaded: the row rises in after this many steps. */
	enterIndex?: number;
	/** Set when the row's list animates removals: how the row leaves. */
	exit?: RowExit;
	/** Called with the row's element when the user unlikes its track here. */
	onUnliked?: (row: HTMLLIElement) => void;
}

/** A dense, scannable row: artwork doubles as the play control. */
export const TrackRow = memo(function TrackRow({
	enterIndex,
	exit,
	onUnliked,
	...props
}: TrackRowProps & RowMotionProps) {
	const { track } = props;
	const isCurrent = useTrackPlayback(track.id) !== null;
	const duration = formatDurationMs(track.duration);
	const row = useRef<HTMLLIElement>(null);
	const entering = enterIndex !== undefined;
	const trackLink = useTrackLink(track.id, listName(props.context));

	const className = cn(
		"track-row transition-colors hover:bg-accent/60",
		isCurrent && "bg-primary/[0.07] hover:bg-primary/10",
		entering && "row-enter",
	);
	const style = entering
		? ({
				"--enter-delay": `${enterIndex * stagger.step * 1000}ms`,
			} as CSSProperties)
		: undefined;

	const content = (
		<>
			<ArtworkButton {...props} />

			<div className="min-w-0">
				<Link
					to="/audio/$id"
					params={{ id: track.id }}
					className={cn(
						"block font-semibold underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none",
						isCurrent && "text-primary",
					)}
					{...trackLink}
				>
					{/* Fit to the text, so a hero morph scales words, not empty space. */}
					<span data-hero="title" className="block w-fit max-w-full truncate">
						{displayTitle(track)}
					</span>
				</Link>

				<p className="truncate text-sm text-muted-foreground">
					{displayCreator(track)}
					<span className="@min-[48rem]:hidden">
						<span aria-hidden> · </span>
						{displaySource(track.source)}
					</span>
					<span className="@min-[30rem]:hidden">
						<span aria-hidden> · </span>
						{duration}
					</span>
				</p>
			</div>

			<span className="hidden truncate text-sm text-muted-foreground @min-[48rem]:block">
				{displaySource(track.source)}
			</span>
			<LicenseBadge
				track={track}
				className="hidden justify-self-start @min-[38rem]:inline-flex"
			/>

			<span className="hidden w-12 text-right text-sm tabular-nums text-muted-foreground @min-[30rem]:block">
				{duration}
			</span>

			<LikeButton
				track={track}
				onToggled={(nowLiked) => {
					if (!nowLiked && row.current) onUnliked?.(row.current);
				}}
			/>
		</>
	);

	// Only lists that animate removals pay for a motion element per row.
	if (exit) {
		return (
			<m.li
				ref={row}
				data-hero-source
				className={className}
				style={style}
				exit={exit}
			>
				{content}
			</m.li>
		);
	}

	return (
		<li ref={row} data-hero-source className={className} style={style}>
			{content}
		</li>
	);
});
