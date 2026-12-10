import { cn } from "#/lib/utils";

/** Animated equaliser bars marking the track that is playing. */
export function PlayingIndicator({
	paused = false,
	className,
}: {
	paused?: boolean;
	className?: string;
}) {
	return (
		<span className={cn("eq", className)} data-paused={paused} aria-hidden>
			<span />
			<span />
			<span />
		</span>
	);
}
