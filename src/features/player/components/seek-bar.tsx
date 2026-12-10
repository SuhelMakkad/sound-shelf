import { useState } from "react";
import { Slider } from "#/components/ui/slider";
import { formatSeconds } from "#/lib/openverse";
import { cn } from "#/lib/utils";
import { player } from "../engine";
import { usePlayerState, useProgress } from "../hooks";

/** Accessible seek slider; it works whether or not a waveform is available. */
export function SeekBar({ className }: { className?: string }) {
	const hasTrack = usePlayerState((state) => state.index >= 0);
	const currentTime = useProgress((state) => state.currentTime);
	const duration = useProgress((state) => state.duration);
	const [scrub, setScrub] = useState<number | null>(null);

	const value = Math.min(scrub ?? currentTime, duration || 0);

	return (
		<div
			className={cn(
				"flex items-center gap-3 text-xs tabular-nums text-muted-foreground",
				className,
			)}
		>
			<span className="w-10 text-right">{formatSeconds(value)}</span>

			<Slider
				thumbLabel="Seek"
				thumbValueText={`${formatSeconds(value)} of ${formatSeconds(duration)}`}
				min={0}
				max={duration || 1}
				step={0.1}
				value={[value]}
				disabled={!hasTrack || !duration}
				onValueChange={([next]) => setScrub(next)}
				onValueCommit={([next]) => {
					player.seek(next);
					setScrub(null);
				}}
				className="flex-1 [&_[data-slot=slider-thumb]]:size-3 [&_[data-slot=slider-thumb]]:opacity-0 hover:[&_[data-slot=slider-thumb]]:opacity-100 focus-within:[&_[data-slot=slider-thumb]]:opacity-100 [&_[data-slot=slider-track]]:h-1"
			/>

			<span className="w-10">{formatSeconds(duration)}</span>
		</div>
	);
}

/** Thin, non-interactive progress line for the compact mobile player. */
export function ProgressLine({ className }: { className?: string }) {
	const progress = useProgress((state) =>
		state.duration ? state.currentTime / state.duration : 0,
	);

	return (
		<div className={cn("h-0.5 w-full bg-border", className)} aria-hidden>
			<div
				className="h-full bg-primary"
				style={{ width: `${Math.min(1, progress) * 100}%` }}
			/>
		</div>
	);
}
