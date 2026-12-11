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

/**
 * Why a track started: the user's pick, a skip, the queue moving on, a
 * retry after an error, or the user playing an ended track again.
 */
export type TrackStartReason =
	| "select"
	| "next"
	| "previous"
	| "jump"
	| "auto"
	| "retry"
	| "replay";

/** Where a track that started playing sits, and how it got there. */
export interface TrackStart {
	reason: TrackStartReason;
	/** Its position in the queue, from 0. */
	index: number;
	queueLength: number;
	context: string | null;
	/** Identifies this listen in heard reports. */
	listen: number;
}

type TrackStartListener = (track: Audio, start: TrackStart) => void;

/** How much of a listen (one start of a track) has been heard so far. */
export interface HeardReport {
	/** The listen, as its start announced it. */
	listen: number;
	/** Seconds of the track heard, each part counted once. */
	heard: number;
	/** The track's length in seconds. */
	duration: number;
}

type HeardListener = (report: HeardReport) => void;

/** Fetches fresh metadata for a track whose media URL failed. */
type TrackResolver = (track: Audio) => Promise<Audio>;

let element: HTMLAudioElement | null = null;
let frame = 0;
/** Increments on every load so stale async results can be ignored. */
let loadToken = 0;
let startedToken = -1;
let loadReason: TrackStartReason = "select";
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
const heardListeners = new Set<HeardListener>();
/** What the current listen played from sources replaced by URL recovery. */
let earlierPlayed: [start: number, end: number][] = [];
/** The current listen's heard seconds as last reported. */
let reportedHeard = 0;
/** The track the current listen is of, whatever the queue holds by now. */
let listenTrack: Audio | null = null;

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

/* ------------------------------- Listening ------------------------------- */

type Range = [start: number, end: number];

function rangesOf(played: TimeRanges) {
	const ranges: Range[] = [];
	for (let i = 0; i < played.length; i += 1)
		ranges.push([played.start(i), played.end(i)]);

	return ranges;
}

/** Seconds the ranges cover together, overlaps counted once. */
function coveredSeconds(ranges: Range[]) {
	const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
	let total = 0;
	let reached = Number.NEGATIVE_INFINITY;

	for (const [from, to] of sorted) {
		if (to <= reached) continue;

		total += to - Math.max(from, reached);
		reached = to;
	}

	return total;
}

/** The listen's length: the element's, else its own track's metadata. */
function listenDuration(audio: HTMLAudioElement) {
	if (Number.isFinite(audio.duration) && audio.duration > 0)
		return audio.duration;

	return listenTrack?.duration ? listenTrack.duration / 1000 : 0;
}

/**
 * Reports how much of the current listen has been heard so far: the media
 * the element reached by playing (its `played` ranges, which a seek or a
 * loop back never extends), so the order and timing of media events do not
 * matter. Nothing is reported before the listen's start is announced, and
 * nothing is lost by waiting: the element keeps the ranges.
 */
function reportHeard(audio: HTMLAudioElement) {
	if (startedToken !== loadToken) return;

	const heard = coveredSeconds([...earlierPlayed, ...rangesOf(audio.played)]);
	if (heard <= reportedHeard) return;

	reportedHeard = heard;

	const report = { listen: loadToken, heard, duration: listenDuration(audio) };
	for (const listener of heardListeners) listener(report);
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

			// A new source starts its `played` ranges afresh.
			reportHeard(audio);
			earlierPlayed = [...earlierPlayed, ...rangesOf(audio.played)];
			listenTrack = fresh;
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

		const { queue, index, context } = playerStore.get();
		const track = queue[index];

		if (track && startedToken !== loadToken) {
			startedToken = loadToken;

			const start = {
				reason: loadReason,
				index,
				queueLength: queue.length,
				context,
				listen: loadToken,
			};
			for (const listener of trackStartListeners) listener(track, start);
		}

		reportHeard(audio);
	});

	audio.addEventListener("waiting", () => {
		if (!audio.paused) setPlayer({ status: "loading" });
	});

	audio.addEventListener("pause", () => {
		stopTicking();
		reportHeard(audio);
		updatePositionState();

		// Only an active track pauses: the event also fires, late, after
		// `stop()` has already reset the player to idle.
		const { status } = playerStore.get();
		if (status === "playing" || status === "loading")
			setPlayer({ status: "paused" });
	});

	audio.addEventListener("ended", () => {
		stopTicking();
		reportHeard(audio);

		// Repeat-one uses the element's `loop`, so `ended` means "advance".
		const { index, queue, repeat } = playerStore.get();
		if (index < queue.length - 1) loadIndex(index + 1, "auto");
		else if (repeat === "all") loadIndex(0, "auto");
		else {
			playIntent = false;
			setPlayer({ status: "ended" });
		}
	});

	audio.addEventListener("error", () => {
		// Clearing `src` can fire an error with no source; that is not a failure.
		if (!audio.getAttribute("src")) return;

		// Recovery may end in failure: what played so far is heard either way.
		reportHeard(audio);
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
	// Unlike animation frames, `timeupdate` keeps coming in background tabs.
	audio.addEventListener("timeupdate", () => reportHeard(audio));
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

function loadIndex(
	index: number,
	reason: TrackStartReason,
	startAtFraction: number | null = null,
) {
	const track = playerStore.get().queue[index];
	if (!track) return;

	// The listen being replaced reports its last stretch first.
	const audio = getElement();
	reportHeard(audio);

	loadToken += 1;
	loadReason = reason;
	earlierPlayed = [];
	reportedHeard = 0;
	listenTrack = track;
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
		loadIndex(Math.max(0, index), "select", options.startAtFraction ?? null);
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
			loadIndex(index, "retry");

			return;
		}

		// Playing an ended track again is a new listen: reloading it starts
		// fresh `played` ranges to measure that listen by.
		if (status === "ended") {
			loadIndex(index, "replay");

			return;
		}

		playIntent = true;

		// Already playing or buffering: a repeated Play (e.g. from the lock
		// screen) gets no new `playing` event, so it must change nothing.
		if (!audio.paused) return;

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

		if (index < queue.length - 1) loadIndex(index + 1, "next");
		else if (repeat === "all" && queue.length > 0) loadIndex(0, "next");
	},

	previous() {
		const { index, queue, repeat } = playerStore.get();

		if (element && element.currentTime > RESTART_THRESHOLD_SECONDS)
			player.seek(0);
		else if (index > 0) loadIndex(index - 1, "previous");
		else if (repeat === "all" && queue.length > 1)
			loadIndex(queue.length - 1, "previous");
		else player.seek(0);
	},

	jumpTo(index: number) {
		loadIndex(index, "jump");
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
		if (element) reportHeard(element);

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

	/**
	 * Notifies when a track actually starts playing, with its place in the
	 * queue and why it started: once per load, and again when an ended track
	 * is played again.
	 */
	onTrackStart(listener: TrackStartListener) {
		trackStartListeners.add(listener);

		return () => {
			trackStartListeners.delete(listener);
		};
	},

	/**
	 * Reports how much of the current listen has been heard as it grows: the
	 * parts of the track reached by playing it, each counted once, so a seek
	 * ahead, a replayed section or a repeat-one loop adds nothing.
	 */
	onHeard(listener: HeardListener) {
		heardListeners.add(listener);

		return () => {
			heardListeners.delete(listener);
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
