import { Link } from "@tanstack/react-router";
import { Loader2, Pause, Play } from "lucide-react";
import { memo } from "react";
import { Artwork } from "#/components/media/artwork";
import { LikeButton } from "#/features/library/components/like-button";
import { PlayingIndicator } from "#/features/player/components/playing-indicator";
import { player } from "#/features/player/engine";
import { useTrackPlayback } from "#/features/player/hooks";
import {
	type Audio,
	displayCreator,
	displaySource,
	displayTitle,
	formatDurationMs,
} from "#/lib/openverse";
import { cn } from "#/lib/utils";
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
			className="group/art relative size-12 shrink-0 overflow-hidden rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
		>
			<Artwork track={track} className="size-full" />

			<span
				data-current={playback !== null}
				className={cn(
					"absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity",
					"group-hover/row:opacity-100 group-focus-visible/art:opacity-100 data-[current=true]:opacity-100",
					"[@media(hover:none)]:bg-black/25 [@media(hover:none)]:opacity-100",
				)}
			>
				{playback === "loading" ? (
					<Loader2 className="size-5 animate-spin" />
				) : playback === "playing" ? (
					<>
						<PlayingIndicator className="text-primary group-hover/art:hidden" />
						<Pause className="hidden size-5 fill-current group-hover/art:block" />
					</>
				) : (
					<Play className="size-5 translate-x-px fill-current" />
				)}
			</span>
		</button>
	);
}

/** A dense, scannable row: artwork doubles as the play control. */
export const TrackRow = memo(function TrackRow(props: TrackRowProps) {
	const { track } = props;
	const isCurrent = useTrackPlayback(track.id) !== null;
	const duration = formatDurationMs(track.duration);

	return (
		<li
			className={cn(
				"group/row grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl p-2 transition-colors hover:bg-accent/60",
				"sm:grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] sm:gap-4",
				isCurrent && "bg-primary/[0.07] hover:bg-primary/10",
			)}
		>
			<ArtworkButton {...props} />

			<div className="min-w-0">
				<Link
					to="/audio/$id"
					params={{ id: track.id }}
					className={cn(
						"block truncate font-semibold underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none",
						isCurrent && "text-primary",
					)}
				>
					{displayTitle(track)}
				</Link>

				<p className="truncate text-sm text-muted-foreground">
					{displayCreator(track)}
					<span aria-hidden> · </span>
					{displaySource(track.source)}
					<span className="sm:hidden">
						<span aria-hidden> · </span>
						{duration}
					</span>
				</p>
			</div>

			<LicenseBadge track={track} className="hidden md:inline-flex" />

			<span className="hidden w-12 text-right text-sm tabular-nums text-muted-foreground sm:block">
				{duration}
			</span>

			<LikeButton track={track} />
		</li>
	);
});
