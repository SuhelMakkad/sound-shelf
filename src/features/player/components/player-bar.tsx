import { Link } from "@tanstack/react-router";
import { ListMusic, TriangleAlert } from "lucide-react";
import * as m from "motion/react-m";
import { type MouseEvent, useRef, useState } from "react";
import { Artwork } from "#/components/media/artwork";
import { ArtworkSwap, TextSwap } from "#/components/motion/swap";
import { Button } from "#/components/ui/button";
import { useTrackLink } from "#/features/audio/track-link";
import { LikeButton } from "#/features/library/components/like-button";
import { duration, ease } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";
import { displayCreator, displayTitle } from "#/lib/openverse";
import { useCurrentTrack, usePlayerState } from "../hooks";
import { NowPlayingSheet } from "./now-playing-sheet";
import { ProgressLine, SeekBar } from "./seek-bar";
import {
	NextButton,
	PlayPauseButton,
	TransportControls,
} from "./transport-controls";
import { VolumeControl } from "./volume-control";

/**
 * Persistent player docked to the bottom of every page. Desktop shows full
 * transport and seek controls; phones get a compact bar that opens the
 * Now Playing sheet.
 */
export function PlayerBar() {
	const track = useCurrentTrack();
	const error = usePlayerState((state) => state.error);
	const [sheetOpen, setSheetOpen] = useState(false);
	const opener = useRef<HTMLElement | null>(null);
	const { ready } = useMotionPolicy();
	const trackLink = useTrackLink(track?.id ?? "", "Player");

	// Remember which control opened the sheet so focus can return to it.
	function openSheet(event: MouseEvent<HTMLElement>) {
		opener.current = event.currentTarget;
		setSheetOpen(true);
	}

	if (!track) return null;

	return (
		<>
			{/* Holds the bar's full height in the page flow (border, phone progress
			    line and safe area included), so the footer is never under it. */}
			<div
				aria-hidden="true"
				data-player-spacer
				className="shrink-0 border-t border-transparent pb-[env(safe-area-inset-bottom)]"
			>
				<div className="h-0.5 md:hidden" />
				<div className="h-(--player-height)" />
			</div>

			{/* Docks from below the first time something plays. Track changes
			    swap only the artwork and text inside, never the controls. */}
			<m.section
				data-hero-source
				aria-label="Audio player"
				initial={ready ? { y: "100%" } : false}
				animate={{ y: 0 }}
				transition={{ duration: duration.dock, ease: ease.out }}
				className="fixed inset-x-0 bottom-0 z-40 border-t bg-player pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_-12px_rgb(0_0_0/0.25)] backdrop-blur-xl"
			>
				<ProgressLine className="md:hidden" />

				<div className="mx-auto grid h-[var(--player-height)] max-w-[1400px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] md:px-5">
					<div className="flex min-w-0 items-center gap-3">
						<button
							type="button"
							onClick={openSheet}
							data-hero="art"
							aria-label="Open now playing"
							className="shrink-0 rounded-lg outline-none transition-[scale] duration-150 ease-out focus-visible:ring-[3px] focus-visible:ring-ring motion-safe:active:scale-95 motion-safe:active:duration-75"
						>
							<ArtworkSwap
								id={track.id}
								className="size-12 overflow-hidden rounded-lg shadow-sm"
							>
								<Artwork track={track} className="size-12" />
							</ArtworkSwap>
						</button>

						<div className="min-w-0">
							{/* Phones: the text opens the sheet. Desktop: it links to the track page. */}
							<button
								type="button"
								onClick={openSheet}
								className="block max-w-full text-left text-sm font-semibold md:hidden"
							>
								<TextSwap id={track.id}>{displayTitle(track)}</TextSwap>
							</button>
							<Link
								to="/audio/$id"
								params={{ id: track.id }}
								data-hero="title"
								className="hidden w-fit max-w-full text-sm font-semibold underline-offset-2 hover:underline md:block"
								{...trackLink}
							>
								<TextSwap id={track.id}>{displayTitle(track)}</TextSwap>
							</Link>

							{error ? (
								<p
									className="flex items-center gap-1 truncate text-xs text-destructive"
									role="alert"
								>
									<TriangleAlert className="size-3 shrink-0" /> {error}
								</p>
							) : (
								<p
									data-hero="creator"
									className="w-fit max-w-full text-xs text-muted-foreground"
								>
									<TextSwap id={track.id}>{displayCreator(track)}</TextSwap>
								</p>
							)}
						</div>

						<LikeButton track={track} className="hidden md:inline-flex" />
					</div>

					<div className="hidden flex-col gap-1 md:flex">
						<TransportControls />
						<SeekBar />
					</div>

					<div className="flex items-center justify-end gap-1">
						<div className="flex items-center gap-1 md:hidden">
							<PlayPauseButton size="icon" />
							<NextButton />
						</div>

						<VolumeControl className="hidden lg:flex" />
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label="Show queue"
							onClick={openSheet}
							className="hidden rounded-full text-muted-foreground hover:text-foreground md:inline-flex"
						>
							<ListMusic />
						</Button>
					</div>
				</div>
			</m.section>

			<NowPlayingSheet
				open={sheetOpen}
				onOpenChange={setSheetOpen}
				returnFocusTo={opener}
			/>
		</>
	);
}
