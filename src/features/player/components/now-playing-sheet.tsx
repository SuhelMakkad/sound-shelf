import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import * as m from "motion/react-m";
import type { RefObject } from "react";
import { Artwork } from "#/components/media/artwork";
import { ArtworkSwap, TextSwap } from "#/components/motion/swap";
import { ScrollArea } from "#/components/ui/scroll-area";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { trackTrackSelected } from "#/features/audio/track-link";
import { LikeButton } from "#/features/library/components/like-button";
import { spring } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";
import {
	displayCreator,
	displaySource,
	displayTitle,
	formatDurationMs,
} from "#/lib/openverse";
import { cn } from "#/lib/utils";
import { player } from "../engine";
import { useCurrentTrack, usePlayerState } from "../hooks";
import { PlayingIndicator } from "./playing-indicator";
import { SeekBar } from "./seek-bar";
import { TransportControls } from "./transport-controls";
import { VolumeControl } from "./volume-control";

function QueueList({ onNavigate }: { onNavigate: () => void }) {
	const queue = usePlayerState((state) => state.queue);
	const index = usePlayerState((state) => state.index);
	const isPlaying = usePlayerState((state) => state.status === "playing");

	return (
		<ol className="flex flex-col gap-0.5">
			{queue.map((track, position) => {
				const isCurrent = position === index;

				return (
					<li
						key={track.id}
						className="group/q flex items-center gap-3 rounded-lg p-1.5 hover:bg-accent/60"
					>
						<button
							type="button"
							onClick={() => player.jumpTo(position)}
							aria-current={isCurrent}
							aria-label={`Play ${displayTitle(track)}`}
							className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
						>
							<span className="flex w-5 shrink-0 justify-center text-xs tabular-nums text-muted-foreground">
								{isCurrent ? (
									<PlayingIndicator
										paused={!isPlaying}
										className="text-primary"
									/>
								) : (
									position + 1
								)}
							</span>
							<Artwork track={track} className="size-10 rounded-md" />
							<span className="min-w-0 flex-1">
								<span
									className={cn(
										"block truncate text-sm font-semibold",
										isCurrent && "text-primary",
									)}
								>
									{displayTitle(track)}
								</span>
								<span className="block truncate text-xs text-muted-foreground">
									{displayCreator(track)}
								</span>
							</span>
							<span className="text-xs tabular-nums text-muted-foreground">
								{formatDurationMs(track.duration)}
							</span>
						</button>

						<Link
							to="/audio/$id"
							params={{ id: track.id }}
							onClick={onNavigate}
							className="sr-only rounded px-1 text-xs text-muted-foreground focus:not-sr-only group-hover/q:not-sr-only hover:text-foreground"
						>
							Details
						</Link>
					</li>
				);
			})}
		</ol>
	);
}

/** Full "now playing" view with the queue; a bottom-up sheet on phones. */
export function NowPlayingSheet({
	open,
	onOpenChange,
	returnFocusTo,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** The control that opened the sheet; it has no Radix trigger to fall back on. */
	returnFocusTo?: RefObject<HTMLElement | null>;
}) {
	const track = useCurrentTrack();
	const context = usePlayerState((state) => state.context);
	const error = usePlayerState((state) => state.error);
	const queueLength = usePlayerState((state) => state.queue.length);
	const isPaused = usePlayerState((state) => state.status === "paused");
	const close = () => onOpenChange(false);
	// Motion reads reduced motion once per element; this one stays mounted.
	const { reduced } = useMotionPolicy();

	if (!track) return null;

	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent
				side="right"
				className="w-full gap-0 sm:max-w-md"
				onCloseAutoFocus={(event) => {
					const target = returnFocusTo?.current;
					if (!target?.isConnected) return;

					event.preventDefault();
					target.focus();
				}}
			>
				{/* The close button stays put while the rest scrolls. */}
				<ScrollArea className="flex-1">
					<SheetHeader className="pb-2">
						<SheetTitle>Now playing</SheetTitle>
						<SheetDescription>
							{context ? `Playing from ${context}` : "Playing a single track"}
						</SheetDescription>
					</SheetHeader>

					<div className="flex flex-col gap-5 px-4 pb-4">
						{/* Settles back a little while paused, like a record lifting off. */}
						<m.div
							className="mx-auto w-full max-w-72"
							initial={false}
							animate={{ scale: isPaused && !reduced ? 0.92 : 1 }}
							transition={spring.artwork}
						>
							<ArtworkSwap
								id={track.id}
								className="w-full overflow-hidden rounded-2xl shadow-lg"
							>
								<Artwork
									track={track}
									className="w-full"
									iconClassName="size-1/3"
								/>
							</ArtworkSwap>
						</m.div>

						<div className="flex items-start gap-3">
							<div className="min-w-0 flex-1">
								<Link
									to="/audio/$id"
									params={{ id: track.id }}
									onClick={() => {
										trackTrackSelected(track.id, "Player");
										close();
									}}
									className="block font-display text-xl font-semibold underline-offset-2 hover:underline"
								>
									<TextSwap id={track.id}>{displayTitle(track)}</TextSwap>
								</Link>
								<p className="text-sm text-muted-foreground">
									<TextSwap id={track.id}>
										{displayCreator(track)} · {displaySource(track.source)}
									</TextSwap>
								</p>
							</div>
							<LikeButton track={track} size="icon" />
						</div>

						{error && (
							<p
								className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
								role="alert"
							>
								{error}{" "}
								{track.foreign_landing_url && (
									<a
										href={track.foreign_landing_url}
										target="_blank"
										rel="noreferrer"
										className="inline-flex items-center gap-1 font-semibold underline"
									>
										Open at source <ExternalLink className="size-3" />
									</a>
								)}
							</p>
						)}

						<SeekBar />
						<TransportControls />
						<VolumeControl className="justify-center" />
					</div>

					{queueLength > 1 && (
						<section className="border-t px-4 pt-4 pb-6" aria-label="Queue">
							<h3 className="mb-2 text-sm font-semibold">
								Queue · {queueLength} tracks
							</h3>
							<QueueList onNavigate={close} />
						</section>
					)}
				</ScrollArea>
			</SheetContent>
		</Sheet>
	);
}
