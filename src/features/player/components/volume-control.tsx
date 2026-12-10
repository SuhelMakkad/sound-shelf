import { Volume1, Volume2, VolumeX } from "lucide-react";
import { Button } from "#/components/ui/button";
import { Slider } from "#/components/ui/slider";
import { cn } from "#/lib/utils";
import { player } from "../engine";
import { usePlayerState } from "../hooks";

export function VolumeControl({ className }: { className?: string }) {
	const volume = usePlayerState((state) => state.volume);
	const muted = usePlayerState((state) => state.muted);
	const canSetVolume = usePlayerState((state) => state.canSetVolume);

	const effective = muted ? 0 : volume;
	const Icon = effective === 0 ? VolumeX : effective < 0.5 ? Volume1 : Volume2;

	return (
		<div className={cn("flex items-center gap-1", className)}>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				aria-label={muted ? "Unmute" : "Mute"}
				aria-pressed={muted}
				onClick={() => player.toggleMute()}
				className="rounded-full text-muted-foreground hover:text-foreground"
			>
				<Icon />
			</Button>

			{/* iOS ignores programmatic volume, so only the mute toggle is shown there. */}
			{canSetVolume && (
				<Slider
					thumbLabel="Volume"
					thumbValueText={`${Math.round(effective * 100)}%`}
					min={0}
					max={1}
					step={0.01}
					value={[effective]}
					onValueChange={([next]) => player.setVolume(next)}
					className="w-24 [&_[data-slot=slider-thumb]]:size-3 [&_[data-slot=slider-track]]:h-1"
				/>
			)}
		</div>
	);
}
