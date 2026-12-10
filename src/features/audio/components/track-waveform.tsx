import { useQuery } from "@tanstack/react-query";
import { type KeyboardEvent, type PointerEvent, useState } from "react";
import { WaveformBars } from "#/components/media/waveform-bars";
import { player } from "#/features/player/engine";
import { usePlayerState, useProgress } from "#/features/player/hooks";
import { selectCurrentTrack } from "#/features/player/store";
import { type Audio, displayTitle, formatSeconds } from "#/lib/openverse";
import { cn } from "#/lib/utils";
import { audioQueries } from "../queries";

interface TrackWaveformProps {
	track: Audio;
	queue?: Audio[];
	index?: number;
	context?: string | null;
	className?: string;
}

const KEY_STEP_SECONDS = 5;
const PAGE_STEP_FRACTION = 0.1;

/**
 * Where a slider key moves a position (fractions 0..1), or null for keys
 * the slider does not handle. `step` is one arrow press as a fraction.
 */
export function moveByKey(key: string, from: number, step: number) {
	const moves: Record<string, () => number> = {
		ArrowLeft: () => from - step,
		ArrowDown: () => from - step,
		ArrowRight: () => from + step,
		ArrowUp: () => from + step,
		PageDown: () => from - PAGE_STEP_FRACTION,
		PageUp: () => from + PAGE_STEP_FRACTION,
		Home: () => 0,
		End: () => 1,
	};

	const move = moves[key];

	return move ? Math.min(1, Math.max(0, move())) : null;
}

/**
 * The slider's ARIA values. Until the track's length is known (no metadata
 * yet and none from Openverse) it counts in percent of the track, so the
 * value can never exceed the maximum.
 */
export function waveformAria(
	time: number,
	duration: number,
	fraction: number | null,
) {
	if (duration > 0) {
		return {
			max: Math.round(duration),
			now: Math.round(Math.min(time, duration)),
			text: `${formatSeconds(time)} of ${formatSeconds(duration)}`,
		};
	}

	const percent = Math.round((fraction ?? 0) * 100);

	return {
		max: 100,
		now: percent,
		text:
			fraction === null
				? `${formatSeconds(time)}, length not known yet`
				: `${percent}% of the track`,
	};
}

function fractionFromPointer(event: PointerEvent<HTMLDivElement>) {
	const rect = event.currentTarget.getBoundingClientRect();

	return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
}

/**
 * Interactive waveform for a track page. Clicking seeks the current track or
 * starts this one at that point. It is a keyboard-operable slider, and the
 * waveform data is optional: without it a neutral shape still seeks.
 */
export function TrackWaveform({
	track,
	queue,
	index = 0,
	context = null,
	className,
}: TrackWaveformProps) {
	const isCurrent = usePlayerState(
		(state) => selectCurrentTrack(state)?.id === track.id,
	);
	const waveform = useQuery(audioQueries.waveform(track.id));
	const [scrub, setScrub] = useState<number | null>(null);
	// Before this track plays, the keyboard picks a start position here.
	const [draft, setDraft] = useState<number | null>(null);

	const fallbackDuration = (track.duration ?? 0) / 1000;
	const currentTime = useProgress((state) =>
		isCurrent ? state.currentTime : 0,
	);
	const duration = useProgress((state) =>
		isCurrent && state.duration ? state.duration : fallbackDuration,
	);
	const playedFraction = duration ? currentTime / duration : 0;
	const preview = scrub ?? (isCurrent ? null : draft);
	const progress = preview ?? playedFraction;

	function commit(fraction: number) {
		setDraft(null);

		if (isCurrent) player.seekToFraction(fraction);
		else
			player.playQueue(queue ?? [track], queue ? index : 0, {
				context,
				startAtFraction: fraction,
			});
	}

	function onPointerDown(event: PointerEvent<HTMLDivElement>) {
		if (event.button !== 0) return;

		event.currentTarget.setPointerCapture(event.pointerId);
		setScrub(fractionFromPointer(event));
	}

	function onPointerMove(event: PointerEvent<HTMLDivElement>) {
		if (scrub !== null) setScrub(fractionFromPointer(event));
	}

	function onPointerUp(event: PointerEvent<HTMLDivElement>) {
		if (scrub === null) return;

		commit(fractionFromPointer(event));
		setScrub(null);
	}

	// Playing: keys seek. Not yet playing: keys move a draft start position
	// and Enter or Space starts playback there, like a click would.
	function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		const step = duration ? KEY_STEP_SECONDS / duration : 0;
		const from = isCurrent ? playedFraction : (draft ?? 0);
		const next = moveByKey(event.key, from, step);

		if (next !== null) {
			event.preventDefault();

			if (isCurrent) player.seekToFraction(next);
			else setDraft(next);

			return;
		}

		if (!isCurrent && (event.key === "Enter" || event.key === " ")) {
			event.preventDefault();
			commit(draft ?? 0);
		}
	}

	const shownTime = preview !== null ? preview * duration : currentTime;
	const aria = waveformAria(shownTime, duration, preview);
	const title = displayTitle(track);

	return (
		<div
			role="slider"
			tabIndex={0}
			aria-label={isCurrent ? `Seek in ${title}` : `Play ${title} from`}
			aria-valuemin={0}
			aria-valuemax={aria.max}
			aria-valuenow={aria.now}
			aria-valuetext={aria.text}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={onPointerUp}
			onPointerCancel={() => setScrub(null)}
			onKeyDown={onKeyDown}
			onBlur={() => setDraft(null)}
			className={cn(
				"group/wave relative cursor-pointer touch-none rounded-lg outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring",
				className,
			)}
		>
			<WaveformBars
				points={waveform.data?.points ?? null}
				progress={progress}
				seed={track.id}
			/>

			<div className="mt-2 flex justify-between text-xs tabular-nums text-muted-foreground">
				<span>{formatSeconds(shownTime)}</span>
				<span>{duration > 0 ? formatSeconds(duration) : "--:--"}</span>
			</div>
		</div>
	);
}
