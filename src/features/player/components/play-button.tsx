import { Loader2, Pause, Play } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "#/components/ui/button";
import { type Audio, displayTitle } from "#/lib/openverse";
import { cn } from "#/lib/utils";
import { player } from "../engine";
import { useTrackPlayback } from "../hooks";

interface PlayButtonProps
	extends Omit<ComponentProps<typeof Button>, "onClick"> {
	track: Audio;
	/** The list this track belongs to; becomes the queue when playback starts. */
	queue?: Audio[];
	index?: number;
	context?: string | null;
	/** Shows "Play"/"Pause" next to the icon. */
	withLabel?: boolean;
}

/** Plays a track (with its list as the queue), or toggles it if it is current. */
export function PlayButton({
	track,
	queue,
	index = 0,
	context = null,
	withLabel = false,
	className,
	size = withLabel ? "lg" : "icon",
	...props
}: PlayButtonProps) {
	const playback = useTrackPlayback(track.id);
	const isActive = playback === "playing" || playback === "loading";
	const title = displayTitle(track);

	return (
		<Button
			type="button"
			size={size}
			aria-label={isActive ? `Pause ${title}` : `Play ${title}`}
			disabled={!track.url}
			onClick={() => {
				if (playback) player.toggle();
				else player.playQueue(queue ?? [track], queue ? index : 0, { context });
			}}
			className={cn("rounded-full", className)}
			{...props}
		>
			{playback === "loading" ? (
				<Loader2 className="animate-spin" />
			) : isActive ? (
				<Pause className="fill-current" />
			) : (
				<Play className="translate-x-px fill-current" />
			)}
			{withLabel && (isActive ? "Pause" : "Play")}
		</Button>
	);
}
