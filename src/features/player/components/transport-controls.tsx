import {
	Loader2,
	Pause,
	Play,
	Repeat,
	Repeat1,
	SkipBack,
	SkipForward,
} from "lucide-react";
import { IconSwap } from "#/components/motion/swap";
import { Button } from "#/components/ui/button";
import { cn } from "#/lib/utils";
import { player } from "../engine";
import { usePlayerState } from "../hooks";
import { selectHasNext, selectHasPrevious } from "../store";

const REPEAT_LABELS = {
	off: "Repeat is off",
	all: "Repeating the queue",
	one: "Repeating this track",
} as const;

export function PlayPauseButton({
	size = "icon-lg",
	className,
}: {
	size?: "icon" | "icon-lg";
	className?: string;
}) {
	const status = usePlayerState((state) => state.status);
	const disabled = usePlayerState((state) => state.index < 0);
	const isActive = status === "playing" || status === "loading";

	return (
		<Button
			type="button"
			size={size}
			disabled={disabled}
			aria-label={isActive ? "Pause" : "Play"}
			onClick={() => player.toggle()}
			className={cn("rounded-full", className)}
		>
			<IconSwap
				id={status === "loading" ? "loading" : isActive ? "pause" : "play"}
			>
				{status === "loading" ? (
					<Loader2 className="animate-spin" />
				) : isActive ? (
					<Pause className="fill-current" />
				) : (
					<Play className="translate-x-px fill-current" />
				)}
			</IconSwap>
		</Button>
	);
}

export function NextButton({ className }: { className?: string }) {
	const hasNext = usePlayerState(selectHasNext);

	return (
		<Button
			type="button"
			variant="ghost"
			size="icon"
			disabled={!hasNext}
			aria-label="Next track"
			onClick={() => player.next()}
			className={cn("rounded-full", className)}
		>
			<SkipForward className="fill-current" />
		</Button>
	);
}

export function PreviousButton({ className }: { className?: string }) {
	const hasPrevious = usePlayerState(selectHasPrevious);

	return (
		<Button
			type="button"
			variant="ghost"
			size="icon"
			disabled={!hasPrevious}
			aria-label="Previous track or restart"
			onClick={() => player.previous()}
			className={cn("rounded-full", className)}
		>
			<SkipBack className="fill-current" />
		</Button>
	);
}

export function RepeatButton({ className }: { className?: string }) {
	const repeat = usePlayerState((state) => state.repeat);
	const Icon = repeat === "one" ? Repeat1 : Repeat;

	return (
		<Button
			type="button"
			variant="ghost"
			size="icon"
			aria-label={`${REPEAT_LABELS[repeat]}. Change repeat mode`}
			title={REPEAT_LABELS[repeat]}
			aria-pressed={repeat !== "off"}
			onClick={() => player.cycleRepeat()}
			className={cn(
				"rounded-full text-muted-foreground",
				repeat !== "off" && "text-primary hover:text-primary",
				className,
			)}
		>
			<Icon />
		</Button>
	);
}

export function TransportControls({ className }: { className?: string }) {
	return (
		<div className={cn("flex items-center justify-center gap-2", className)}>
			<RepeatButton />
			<PreviousButton />
			<PlayPauseButton />
			<NextButton />
			{/* Balances the repeat button so play stays centred. */}
			<span className="size-9" aria-hidden />
		</div>
	);
}
