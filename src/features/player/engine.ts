/**
 * The playback engine owns the single HTMLAudioElement for the whole app.
 * React never touches the element directly: it calls `player` actions (from
 * the user's gesture, so autoplay rules are satisfied) and reads state from
 * `playerStore` / `progressStore`, which only change in response to real
 * media events.
 */
import {
	type Audio,
	displayCreator,
	displaySource,
	displayTitle,
	isSensitive,
} from "#/lib/openverse";
import { patchState } from "#/lib/store";
import {
	DEFAULT_VOLUME,
	INITIAL_PROGRESS_STATE,
	type PlayerState,
	playerStore,
	progressStore,
	type RepeatMode,
	selectCurrentTrack,
} from "./store";

const VOLUME_STORAGE_KEY = "sound-shelf:volume";
const RESTART_THRESHOLD_SECONDS = 3;
const REPEAT_ORDER: RepeatMode[] = ["off", "all", "one"];

type TrackStartListener = (track: Audio) => void;

/** Fetches fresh metadata for a track whose media URL failed. */
type TrackResolver = (track: Audio) => Promise<Audio>;

let element: HTMLAudioElement | null = null;
let frame = 0;
/** Increments on every load so stale async results can be ignored. */
let loadToken = 0;
let startedToken = -1;
let refreshedToken = -1;
let resolveTrack: TrackResolver | null = null;
/** Where to start the next loaded track, as a fraction of its duration. */
let pendingSeekFraction: number | null = null;
/**
 * Whether the user wants audio playing. Async work (URL recovery) checks it
 * before resuming, so a Pause pressed meanwhile is never overridden.
 */
let playIntent = false;
const trackStartListeners = new Set<TrackStartListener>();

const setPlayer = (patch: Partial<PlayerState>) =>
	patchState(playerStore, patch);

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value));
}

function currentTrack() {
	return selectCurrentTrack(playerStore.get());
}

/* ------------------------------ Persistence ------------------------------ */

function readStoredVolume() {
	try {
		const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
		if (!raw) return null;

		const parsed = JSON.parse(raw) as { volume?: unknown; muted?: unknown };
		const volume =
			typeof parsed.volume === "number"
				? clamp(parsed.volume, 0, 1)
				: DEFAULT_VOLUME;

		return { volume, muted: parsed.muted === true };
	} catch {
		return null;
	}
}

function storeVolume(volume: number, muted: boolean) {
	try {
		window.localStorage.setItem(
			VOLUME_STORAGE_KEY,
			JSON.stringify({ volume, muted }),
		);
	} catch {
		// Storage can be full or disabled; volume persistence is best effort.
	}
}

/** iOS Safari ignores programmatic volume: the value reads back as 1. */
function detectVolumeSupport() {
	const probe = new window.Audio();
	probe.volume = 0.5;

	return probe.volume === 0.5;
}

/* -------------------------------- Progress ------------------------------- */

function readDuration(audio: HTMLAudioElement) {
	if (Number.isFinite(audio.duration) && audio.duration > 0)
		return audio.duration;

	const fallback = currentTrack()?.duration;

	return fallback ? fallback / 1000 : 0;
}

function readBuffered(audio: HTMLAudioElement) {
	const { buffered } = audio;

	return buffered.length > 0 ? buffered.end(buffered.length - 1) : 0;
}

function syncProgress() {
	if (!element) return;

	progressStore.setState(() => ({
		currentTime: element?.currentTime ?? 0,
		duration: element ? readDuration(element) : 0,
		bufferedUntil: element ? readBuffered(element) : 0,
	}));
}

// Media `timeupdate` fires only ~4x a second, which looks jerky on short
// sounds, so progress is sampled every frame while audio is playing.
function tick() {
	syncProgress();
	frame = window.requestAnimationFrame(tick);
}

function startTicking() {
	if (!frame) frame = window.requestAnimationFrame(tick);
}

function stopTicking() {
	if (frame) window.cancelAnimationFrame(frame);

	frame = 0;
	syncProgress();
}

/* --------------------------------- Errors -------------------------------- */

function describeMediaError(audio: HTMLAudioElement) {
	switch (audio.error?.code) {
		case MediaError.MEDIA_ERR_NETWORK:
			return "A network error stopped this track.";
		case MediaError.MEDIA_ERR_DECODE:
		case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
			return "This track's file can't be played here. Try it at the source.";
		default:
			return "This track couldn't be played.";
	}
}

function fail(message: string) {
	playIntent = false;
	stopTicking();
	setPlayer({ status: "error", error: message });
}

/**
 * Provider URLs can expire. On the first media failure for a load, refetch
 * the track's metadata once and retry if Openverse returns a different URL.
 */
function recoverFromMediaError(audio: HTMLAudioElement) {
	const track = currentTrack();
	const token = loadToken;
	const message = describeMediaError(audio);

	if (!track || !resolveTrack || refreshedToken === token) {
		fail(message);

		return;
	}

	refreshedToken = token;
	setPlayer({ status: "loading" });

	resolveTrack(track)
		.then((fresh) => {
			if (token !== loadToken) return;

			if (!fresh.url || fresh.url === track.url) {
				fail(message);

				return;
			}

			const { queue, index } = playerStore.get();
			setPlayer({
				queue: queue.map((item, i) => (i === index ? fresh : item)),
			});

			// The refreshed record may differ (title, artwork, sensitivity).
			updateMediaMetadata(fresh);

			audio.src = fresh.url;

			if (playIntent) playElement(audio, token);
			else setPlayer({ status: "paused" });
		})
		.catch(() => {
			if (token === loadToken) fail(message);
		});
}

/* --------------------------------- Element ------------------------------- */

function attachListeners(audio: HTMLAudioElement) {
	audio.addEventListener("play", () => {
		if (playerStore.get().status !== "playing")
			setPlayer({ status: "loading" });
	});

	audio.addEventListener("playing", () => {
		setPlayer({ status: "playing", error: null });
		startTicking();
		updatePositionState();

		const track = currentTrack();
		if (track && startedToken !== loadToken) {
			startedToken = loadToken;
			for (const listener of trackStartListeners) listener(track);
		}
	});

	audio.addEventListener("waiting", () => {
		if (!audio.paused) setPlayer({ status: "loading" });
	});

	audio.addEventListener("pause", () => {
		stopTicking();
		updatePositionState();

		// Only an active track pauses: the event also fires, late, after
		// `stop()` has already reset the player to idle.
		const { status } = playerStore.get();
		if (status === "playing" || status === "loading")
			setPlayer({ status: "paused" });
	});

	audio.addEventListener("ended", () => {
		stopTicking();

		// Repeat-one uses the element's `loop`, so `ended` means "advance".
		const { index, queue, repeat } = playerStore.get();
		if (index < queue.length - 1) loadIndex(index + 1);
		else if (repeat === "all") loadIndex(0);
		else {
			playIntent = false;
			setPlayer({ status: "ended" });
		}
	});

	audio.addEventListener("error", () => {
		// Clearing `src` can fire an error with no source; that is not a failure.
		if (!audio.getAttribute("src")) return;

		recoverFromMediaError(audio);
	});

	audio.addEventListener("loadedmetadata", () => {
		if (pendingSeekFraction !== null) {
			const duration = readDuration(audio);
			if (duration)
				audio.currentTime = clamp(pendingSeekFraction, 0, 1) * duration;

			pendingSeekFraction = null;
		}

		syncProgress();
		updatePositionState();
	});
	audio.addEventListener("durationchange", () => {
		syncProgress();
		updatePositionState();
	});
	audio.addEventListener("progress", syncProgress);
	audio.addEventListener("ratechange", updatePositionState);
	audio.addEventListener("seeked", () => {
		syncProgress();
		updatePositionState();
	});

	audio.addEventListener("volumechange", () => {
		setPlayer({ volume: audio.volume, muted: audio.muted });
		storeVolume(audio.volume, audio.muted);
	});
}

function getElement() {
	if (element) return element;

	element = new window.Audio();
	element.preload = "metadata";

	const stored = readStoredVolume();
	element.volume = stored?.volume ?? DEFAULT_VOLUME;
	element.muted = stored?.muted ?? false;
	element.loop = playerStore.get().repeat === "one";

	attachListeners(element);
	registerMediaSession();

	return element;
}

function playElement(audio: HTMLAudioElement, token: number) {
	audio.play().catch((error: unknown) => {
		// A newer load or pause superseded this request.
		if (token !== loadToken) return;
		if (error instanceof DOMException && error.name === "AbortError") return;

		// The browser blocked playback without a user gesture.
		if (error instanceof DOMException && error.name === "NotAllowedError") {
			playIntent = false;
			setPlayer({ status: "paused" });

			return;
		}

		// Unsupported sources also surface through the element's `error` event,
		// which owns recovery; only report errors that will not.
		if (!audio.error) fail(describeMediaError(audio));
	});
}

function loadIndex(index: number, startAtFraction: number | null = null) {
	const track = playerStore.get().queue[index];
	if (!track) return;

	const audio = getElement();
	loadToken += 1;
	pendingSeekFraction = startAtFraction;
	playIntent = true;

	setPlayer({ index, error: null, status: "loading" });
	progressStore.setState(() => ({
		...INITIAL_PROGRESS_STATE,
		duration: track.duration ? track.duration / 1000 : 0,
	}));
	updateMediaMetadata(track);
	clearPositionState();

	if (!track.url) {
		audio.removeAttribute("src");
		audio.load();
		fail("This track has no playable file.");

		return;
	}

	audio.src = track.url;
	playElement(audio, loadToken);
}

/* ----------------------------- Media Session ----------------------------- */

function mediaSession() {
	return typeof navigator !== "undefined" && "mediaSession" in navigator
		? navigator.mediaSession
		: null;
}

function updateMediaMetadata(track: Audio) {
	const session = mediaSession();
	if (!session || typeof MediaMetadata === "undefined") return;

	session.metadata = new MediaMetadata({
		title: displayTitle(track),
		artist: displayCreator(track),
		album: displaySource(track.source),
		// Like in-app artwork, never show a flagged track's image.
		artwork:
			track.thumbnail && !isSensitive(track) ? [{ src: track.thumbnail }] : [],
	});
}

/** The previous track's position must not linger on the lock screen. */
function clearPositionState() {
	try {
		mediaSession()?.setPositionState?.();
	} catch {
		// Not supported.
	}
}

function updatePositionState() {
	const session = mediaSession();
	if (!session || !("setPositionState" in session) || !element) return;

	const duration = readDuration(element);
	if (!duration) return;

	try {
		session.setPositionState({
			duration,
			playbackRate: element.playbackRate,
			position: clamp(element.currentTime, 0, duration),
		});
	} catch {
		// Some browsers throw for transient states such as loading.
	}
}

function registerMediaSession() {
	const session = mediaSession();
	if (!session) return;

	const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
		["play", () => player.play()],
		["pause", () => player.pause()],
		["previoustrack", () => player.previous()],
		["nexttrack", () => player.next()],
		["seekbackward", (details) => player.seekBy(-(details.seekOffset ?? 10))],
		["seekforward", (details) => player.seekBy(details.seekOffset ?? 10)],
		["seekto", (details) => player.seek(details.seekTime ?? 0)],
	];

	for (const [action, handler] of handlers) {
		try {
			session.setActionHandler(action, handler);
		} catch {
			// The browser does not support this action.
		}
	}

	playerStore.subscribe((state) => {
		session.playbackState =
			state.status === "playing" || state.status === "loading"
				? "playing"
				: state.status === "idle"
					? "none"
					: "paused";
	});
}

/* -------------------------------- Actions -------------------------------- */

export interface PlayOptions {
	/** Human label for the queue's origin, shown in the player. */
	context?: string | null;
	/** Start position as a fraction (0..1) of the track's duration. */
	startAtFraction?: number;
}

export const player = {
	/** Replaces the queue with a snapshot of `tracks` and plays `startIndex`. */
	playQueue(tracks: Audio[], startIndex = 0, options: PlayOptions = {}) {
		const playable = tracks.filter((track) => track.url);
		const startId = tracks[startIndex]?.id;
		const index = playable.findIndex((track) => track.id === startId);
		if (playable.length === 0) return;

		setPlayer({ queue: playable, context: options.context ?? null });
		loadIndex(Math.max(0, index), options.startAtFraction ?? null);
	},

	/** Plays a single track on its own. */
	playTrack(track: Audio, options: PlayOptions = {}) {
		player.playQueue([track], 0, options);
	},

	play() {
		const { index, status } = playerStore.get();
		if (index < 0) return;

		const audio = getElement();
		if (status === "error" || !audio.getAttribute("src")) {
			loadIndex(index);

			return;
		}

		playIntent = true;

		// Already playing or buffering: a repeated Play (e.g. from the lock
		// screen) gets no new `playing` event, so it must change nothing.
		if (!audio.paused) return;

		if (status === "ended") audio.currentTime = 0;

		setPlayer({ status: "loading" });
		playElement(audio, loadToken);
	},

	pause() {
		playIntent = false;
		element?.pause();

		// While a failed track's URL is being refreshed the element is not
		// playing, so no `pause` event will come to end the loading state.
		if (playerStore.get().status === "loading" && element?.paused)
			setPlayer({ status: "paused" });
	},

	toggle() {
		const { status } = playerStore.get();

		if (status === "playing" || status === "loading") player.pause();
		else player.play();
	},

	next() {
		const { index, queue, repeat } = playerStore.get();

		if (index < queue.length - 1) loadIndex(index + 1);
		else if (repeat === "all" && queue.length > 0) loadIndex(0);
	},

	previous() {
		const { index, queue, repeat } = playerStore.get();

		if (element && element.currentTime > RESTART_THRESHOLD_SECONDS)
			player.seek(0);
		else if (index > 0) loadIndex(index - 1);
		else if (repeat === "all" && queue.length > 1) loadIndex(queue.length - 1);
		else player.seek(0);
	},

	jumpTo(index: number) {
		loadIndex(index);
	},

	seek(seconds: number) {
		if (!element || playerStore.get().index < 0) return;

		const duration = readDuration(element);

		// The latest seek wins over a start position still waiting for metadata.
		pendingSeekFraction = null;

		// Without a duration yet, the element keeps the time as its start
		// position (the media spec's default playback start position).
		element.currentTime = duration
			? clamp(seconds, 0, duration)
			: Math.max(0, seconds);
		syncProgress();
	},

	seekBy(deltaSeconds: number) {
		if (element) player.seek(element.currentTime + deltaSeconds);
	},

	/** Seeks to a fraction (0..1) of the current track. */
	seekToFraction(fraction: number) {
		if (!element || playerStore.get().index < 0) return;

		const duration = readDuration(element);

		// Without a duration yet, the latest request waits for metadata.
		if (!duration) {
			pendingSeekFraction = clamp(fraction, 0, 1);
			return;
		}

		player.seek(clamp(fraction, 0, 1) * duration);
	},

	setVolume(volume: number) {
		const audio = getElement();
		audio.volume = clamp(volume, 0, 1);
		if (audio.volume > 0 && audio.muted) audio.muted = false;
	},

	toggleMute() {
		const audio = getElement();
		audio.muted = !audio.muted;
	},

	cycleRepeat() {
		const { repeat } = playerStore.get();
		const next =
			REPEAT_ORDER[(REPEAT_ORDER.indexOf(repeat) + 1) % REPEAT_ORDER.length];

		setPlayer({ repeat: next });
		if (element) element.loop = next === "one";
	},

	/** Stops playback and clears the queue. */
	stop() {
		loadToken += 1;
		pendingSeekFraction = null;
		playIntent = false;
		clearPositionState();

		if (element) {
			element.pause();
			element.removeAttribute("src");
			element.load();
		}

		stopTicking();
		setPlayer({
			queue: [],
			index: -1,
			context: null,
			status: "idle",
			error: null,
		});
		progressStore.setState(() => INITIAL_PROGRESS_STATE);
	},

	/** Notifies once per load when a track actually starts playing. */
	onTrackStart(listener: TrackStartListener) {
		trackStartListeners.add(listener);

		return () => {
			trackStartListeners.delete(listener);
		};
	},

	setTrackResolver(resolver: TrackResolver | null) {
		resolveTrack = resolver;
	},

	/** Restores persisted preferences into the store after hydration. */
	hydrate() {
		const stored = readStoredVolume();

		setPlayer({ ...stored, canSetVolume: detectVolumeSupport() });
	},
};

export type Player = typeof player;
