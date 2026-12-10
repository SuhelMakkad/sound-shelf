import { createStore } from "@tanstack/react-store";
import type { Audio } from "#/lib/openverse";

export type PlaybackStatus =
	| "idle"
	| "loading"
	| "playing"
	| "paused"
	| "ended"
	| "error";

export type RepeatMode = "off" | "all" | "one";

export interface PlayerState {
	/** Snapshot of the list the user pressed play in; later list changes never alter it. */
	queue: Audio[];
	/** Index of the current track in `queue`, or -1 when nothing is loaded. */
	index: number;
	/** Human label for where the queue came from, e.g. "Search · rain". */
	context: string | null;
	status: PlaybackStatus;
	error: string | null;
	repeat: RepeatMode;
	volume: number;
	muted: boolean;
	/** iOS Safari ignores programmatic volume, so the UI hides the slider there. */
	canSetVolume: boolean;
}

/**
 * Playback position lives in its own store because it changes many times a
 * second; only the seek bar, waveform and time labels subscribe to it.
 */
export interface ProgressState {
	currentTime: number;
	duration: number;
	bufferedUntil: number;
}

export const DEFAULT_VOLUME = 0.8;

export const INITIAL_PLAYER_STATE: PlayerState = {
	queue: [],
	index: -1,
	context: null,
	status: "idle",
	error: null,
	repeat: "off",
	volume: DEFAULT_VOLUME,
	muted: false,
	canSetVolume: true,
};

export const INITIAL_PROGRESS_STATE: ProgressState = {
	currentTime: 0,
	duration: 0,
	bufferedUntil: 0,
};

export const playerStore = createStore<PlayerState>(INITIAL_PLAYER_STATE);

export const progressStore = createStore<ProgressState>(INITIAL_PROGRESS_STATE);

export function selectCurrentTrack(state: PlayerState): Audio | null {
	return state.queue[state.index] ?? null;
}

export function selectIsPlaying(state: PlayerState) {
	return state.status === "playing" || state.status === "loading";
}

export function selectHasNext(state: PlayerState) {
	if (state.index < 0) return false;

	return state.repeat === "all" || state.index < state.queue.length - 1;
}

export function selectHasPrevious(state: PlayerState) {
	return state.index >= 0;
}
