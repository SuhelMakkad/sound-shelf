import { Link } from "@tanstack/react-router";
import { Artwork } from "#/components/media/artwork";
import { LikeButton } from "#/features/library/components/like-button";
import { PlayButton } from "#/features/player/components/play-button";
import { useTrackPlayback } from "#/features/player/hooks";
import { listName } from "#/lib/analytics";
import {
	type Audio,
	displayCreator,
	displayTitle,
	formatDurationMs,
} from "#/lib/openverse";
import { cn } from "#/lib/utils";
import { useTrackLink } from "../track-link";

interface TrackCardProps {
	track: Audio;
	index: number;
	queue: Audio[];
	context: string | null;
}

export function TrackCard({ track, index, queue, context }: TrackCardProps) {
	const isCurrent = useTrackPlayback(track.id) !== null;
	const trackLink = useTrackLink(track.id, listName(context));

	return (
		<article data-hero-source className="group/card">
			<div className="relative isolate overflow-hidden rounded-2xl">
				<Link
					to="/audio/$id"
					params={{ id: track.id }}
					tabIndex={-1}
					aria-hidden
					{...trackLink}
				>
					<Artwork
						data-hero="art"
						track={track}
						className="w-full transition-transform duration-500 ease-smooth-out motion-safe:group-hover/card:scale-105"
					/>
				</Link>

				<span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/40 to-transparent" />
				{track.duration != null && (
					<span className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-black/55 px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums backdrop-blur-md">
						{formatDurationMs(track.duration)}
					</span>
				)}
				<PlayButton
					track={track}
					queue={queue}
					index={index}
					context={context}
					className={cn(
						"absolute right-3 bottom-3 border border-white/30 bg-black/45 text-white shadow-md backdrop-blur-md transition duration-200 hover:bg-white hover:text-black motion-safe:hover:scale-105",
						isCurrent && "bg-primary text-primary-foreground",
					)}
				/>
			</div>

			<div className="mt-2.5 flex items-start gap-1">
				<div className="min-w-0 flex-1">
					<Link
						to="/audio/$id"
						params={{ id: track.id }}
						className={cn(
							"block rounded text-[0.95rem] font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring underline-offset-2 hover:underline",
							isCurrent && "text-primary",
						)}
						{...trackLink}
					>
						{/* Fit to the text, so a hero morph scales words, not empty space. */}
						<span data-hero="title" className="block w-fit max-w-full truncate">
							{displayTitle(track)}
						</span>
					</Link>
					<p
						data-hero="creator"
						className="w-fit max-w-full truncate text-sm text-muted-foreground"
					>
						{displayCreator(track)}
					</p>
				</div>
				<LikeButton
					track={track}
					className="shrink-0 focus-visible:ring-inset"
				/>
			</div>
		</article>
	);
}
