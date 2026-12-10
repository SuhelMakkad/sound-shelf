import { Link } from "@tanstack/react-router";
import { Artwork } from "#/components/media/artwork";
import { PlayButton } from "#/features/player/components/play-button";
import { useTrackPlayback } from "#/features/player/hooks";
import { type Audio, displayCreator, displayTitle } from "#/lib/openverse";
import { cn } from "#/lib/utils";

interface TrackCardProps {
	track: Audio;
	index: number;
	queue: Audio[];
	context: string | null;
}

export function TrackCard({ track, index, queue, context }: TrackCardProps) {
	const isCurrent = useTrackPlayback(track.id) !== null;

	return (
		<article className="group/card w-36 shrink-0 sm:w-44">
			<div className="relative">
				<Link
					to="/audio/$id"
					params={{ id: track.id }}
					tabIndex={-1}
					aria-hidden
				>
					<Artwork
						track={track}
						className="w-full rounded-xl shadow-sm ring-1 ring-border transition-[translate,box-shadow] duration-200 ease-smooth-out group-hover/card:shadow-md motion-safe:group-hover/card:-translate-y-0.5"
					/>
				</Link>

				<PlayButton
					track={track}
					queue={queue}
					index={index}
					context={context}
					size="icon-lg"
					className={cn(
						"absolute right-2 bottom-2 shadow-lg transition duration-200 ease-smooth-out",
						"translate-y-1 opacity-0 group-hover/card:translate-y-0 group-hover/card:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100",
						"[@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100",
						isCurrent && "translate-y-0 opacity-100",
					)}
				/>
			</div>

			<Link
				to="/audio/$id"
				params={{ id: track.id }}
				className={cn(
					"mt-2.5 block truncate text-sm font-semibold underline-offset-2 hover:underline",
					isCurrent && "text-primary",
				)}
			>
				{displayTitle(track)}
			</Link>
			<p className="truncate text-xs text-muted-foreground">
				{displayCreator(track)}
			</p>
		</article>
	);
}
