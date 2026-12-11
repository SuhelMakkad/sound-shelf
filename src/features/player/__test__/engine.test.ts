import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Audio } from "#/lib/openverse";
import { makeTrack } from "#/test/fixtures";

/**
 * A scriptable stand-in for HTMLAudioElement: tests fire media events by
 * hand. Like browsers, `pause` is dispatched asynchronously.
 */
class FakeAudio extends EventTarget {
	static instances: FakeAudio[] = [];

	paused = true;
	seeking = false;
	currentTime = 0;
	duration = Number.NaN;
	volume = 1;
	muted = false;
	loop = false;
	playbackRate = 1;
	preload = "";
	error: { code: number } | null = null;
	buffered = { length: 0, end: () => 0 };
	playedRanges: [number, number][] = [];
	playCalls = 0;
	#src: string | null = null;

	constructor() {
		super();
		FakeAudio.instances.push(this);
	}

	get src() {
		return this.#src ?? "";
	}

	set src(value: string) {
		this.#src = value;
		this.error = null;
		this.currentTime = 0;
		this.duration = Number.NaN;
		this.playedRanges = [];
	}

	get played() {
		const ranges = this.playedRanges;

		return {
			length: ranges.length,
			start: (i: number) => ranges[i][0],
			end: (i: number) => ranges[i][1],
		};
	}

	getAttribute(name: string) {
		return name === "src" ? this.#src : null;
	}

	removeAttribute(name: string) {
		if (name === "src") this.#src = null;
	}

	load() {
		this.playedRanges = [];
	}

	play() {
		this.playCalls += 1;
		this.paused = false;
		this.emit("play");

		return Promise.resolve();
	}

	pause() {
		if (this.paused) return;

		this.paused = true;
		queueMicrotask(() => this.emit("pause"));
	}

	emit(type: string) {
		this.dispatchEvent(new Event(type));
	}
}

function deferred<T>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((done) => {
		resolve = done;
	});

	return { promise, resolve };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

class FakeMediaMetadata {
	artwork: { src: string }[];

	constructor(init: { artwork?: { src: string }[] }) {
		this.artwork = init.artwork ?? [];
	}
}

const session = {
	metadata: null as FakeMediaMetadata | null,
	playbackState: "none",
	setActionHandler: vi.fn(),
	setPositionState: vi.fn(),
};

async function loadEngine() {
	vi.resetModules();

	const engine = await import("../engine");
	const store = await import("../store");

	return { player: engine.player, playerStore: store.playerStore };
}

function audio() {
	const element = FakeAudio.instances[0];
	if (!element) throw new Error("No audio element was created");

	return element;
}

beforeEach(() => {
	FakeAudio.instances = [];
	session.metadata = null;
	session.setPositionState.mockClear();

	vi.stubGlobal("Audio", FakeAudio);
	vi.stubGlobal("MediaError", {
		MEDIA_ERR_ABORTED: 1,
		MEDIA_ERR_NETWORK: 2,
		MEDIA_ERR_DECODE: 3,
		MEDIA_ERR_SRC_NOT_SUPPORTED: 4,
	});
	vi.stubGlobal("navigator", { ...navigator, mediaSession: session });
	vi.stubGlobal("MediaMetadata", FakeMediaMetadata);
});

afterEach(() => vi.unstubAllGlobals());

describe("player engine", () => {
	it("keeps a stopped player idle when the late pause event arrives", async () => {
		const { player, playerStore } = await loadEngine();

		player.playQueue([makeTrack()]);
		audio().emit("playing");
		player.stop();
		await flush();

		expect(playerStore.get().status).toBe("idle");
	});

	it("treats Play as a no-op while already playing", async () => {
		const { player, playerStore } = await loadEngine();

		player.playQueue([makeTrack()]);
		audio().emit("playing");
		player.play();

		expect(playerStore.get().status).toBe("playing");
		expect(audio().playCalls).toBe(1);
	});

	it("lets a later seek win over a pending start position", async () => {
		const { player } = await loadEngine();

		player.playQueue([makeTrack()], 0, { startAtFraction: 0.8 });
		player.seek(10);

		audio().duration = 100;
		audio().emit("loadedmetadata");

		expect(audio().currentTime).toBe(10);
	});

	it("keeps the latest fractional seek while the duration is unknown", async () => {
		const { player } = await loadEngine();

		player.playQueue([makeTrack({ duration: null })], 0, {
			startAtFraction: 0.8,
		});
		player.seekToFraction(0.2);

		audio().duration = 100;
		audio().emit("loadedmetadata");

		expect(audio().currentTime).toBe(20);
	});

	it("keeps the latest absolute seek while the duration is unknown", async () => {
		const { player } = await loadEngine();

		player.playQueue([makeTrack({ duration: null })], 0, {
			startAtFraction: 0.8,
		});
		player.seek(10);

		audio().duration = 100;
		audio().emit("loadedmetadata");

		expect(audio().currentTime).toBe(10);
	});

	it("never sends a sensitive track's thumbnail to the lock screen", async () => {
		const { player } = await loadEngine();
		const thumbnail = "https://example.org/cover.jpg";

		player.playQueue([makeTrack({ id: "safe", thumbnail })]);
		expect(session.metadata?.artwork).toEqual([{ src: thumbnail }]);

		player.playQueue([makeTrack({ id: "flagged", thumbnail, mature: true })]);
		expect(session.metadata?.artwork).toEqual([]);
	});

	it("still applies the start position when nothing seeks first", async () => {
		const { player } = await loadEngine();

		player.playQueue([makeTrack()], 0, { startAtFraction: 0.8 });
		audio().duration = 100;
		audio().emit("loadedmetadata");

		expect(audio().currentTime).toBe(80);
	});

	it("wraps to the first track at the end when repeating all", async () => {
		const { player, playerStore } = await loadEngine();
		const tracks = [makeTrack({ id: "a" }), makeTrack({ id: "b" })];

		player.playQueue(tracks, 1);
		player.cycleRepeat();
		audio().emit("ended");

		expect(playerStore.get().index).toBe(0);
		expect(audio().src).toBe(tracks[0].url);
	});

	it("tells start listeners where the track sits and why it started", async () => {
		const { player } = await loadEngine();
		const tracks = [makeTrack({ id: "a" }), makeTrack({ id: "b" })];
		const starts: unknown[] = [];

		player.onTrackStart((track, start) =>
			starts.push({ id: track.id, ...start }),
		);

		player.playQueue(tracks, 0, { context: "Search · rain" });
		audio().emit("playing");
		audio().emit("ended");
		audio().emit("playing");
		player.previous();
		audio().emit("playing");
		player.next();
		audio().emit("playing");

		expect(starts).toEqual([
			{
				id: "a",
				reason: "select",
				index: 0,
				queueLength: 2,
				context: "Search · rain",
				listen: expect.any(Number),
			},
			{
				id: "b",
				reason: "auto",
				index: 1,
				queueLength: 2,
				context: "Search · rain",
				listen: expect.any(Number),
			},
			{
				id: "a",
				reason: "previous",
				index: 0,
				queueLength: 2,
				context: "Search · rain",
				listen: expect.any(Number),
			},
			{
				id: "b",
				reason: "next",
				index: 1,
				queueLength: 2,
				context: "Search · rain",
				listen: expect.any(Number),
			},
		]);
	});

	it("reports a start once per load, not on resume after a pause", async () => {
		const { player } = await loadEngine();
		const listener = vi.fn();

		player.onTrackStart(listener);
		player.playQueue([makeTrack()]);
		audio().emit("playing");
		player.pause();
		await flush();
		player.play();
		audio().emit("playing");

		expect(listener).toHaveBeenCalledTimes(1);
	});

	describe("time heard", () => {
		async function playing(duration: number) {
			const engine = await loadEngine();
			const heard: { listen: number; heard: number }[] = [];
			const starts: { reason: string; listen: number }[] = [];

			engine.player.onHeard(({ listen, heard: seconds, duration: length }) => {
				expect(length).toBe(duration);
				heard.push({ listen, heard: seconds });
			});
			engine.player.onTrackStart((_, start) =>
				starts.push({ reason: start.reason, listen: start.listen }),
			);
			engine.player.playQueue([makeTrack({ id: "a" })]);

			const element = audio();
			element.duration = duration;
			element.emit("playing");

			return { ...engine, element, heard, starts };
		}

		function played(element: FakeAudio, ...ranges: [number, number][]) {
			element.playedRanges = ranges;
			element.emit("timeupdate");
		}

		const seconds = (reports: { heard: number }[]) =>
			reports.map((report) => report.heard);

		it("reports the share of the track reached by playing it", async () => {
			const { element, heard } = await playing(100);

			played(element, [0, 2]);

			// A seek ahead to 50, played on to 51: the jump adds nothing.
			played(element, [0, 2], [50, 51]);

			// Played back over what was already heard: still counted once.
			played(element, [0, 2], [40, 51]);

			expect(seconds(heard)).toEqual([2, 3, 13]);
		});

		it("reports the end of a track that plays out, whatever the event order", async () => {
			const { element, heard } = await playing(1);

			// The element has played it all; only `ended` runs.
			element.paused = true;
			element.playedRanges = [[0, 1]];
			element.emit("ended");

			expect(seconds(heard)).toEqual([1]);
		});

		it("counts a repeat-one loop as one listen of the track", async () => {
			const { player, element, heard, starts } = await playing(0.5);

			player.cycleRepeat();
			player.cycleRepeat();
			played(element, [0, 0.25]);
			played(element, [0, 0.5]);

			// Looped several times since: the same audio again.
			played(element, [0, 0.5]);

			expect(seconds(heard)).toEqual([0.25, 0.5]);
			expect(starts.map((start) => start.reason)).toEqual(["select"]);
		});

		it("reports what played before a late or reordered event", async () => {
			const { element, heard } = await playing(0.5);

			// Pause, resume and a delayed `playing`: the ranges already hold it.
			element.playedRanges = [[0, 0.375]];
			element.emit("pause");
			element.emit("playing");
			element.emit("seeked");

			expect(seconds(heard)).toEqual([0.375]);
		});

		it("reports a listen's last stretch before a new queue replaces it", async () => {
			const { player, element, heard, starts } = await playing(1);

			element.playedRanges = [[0, 0.96]];
			player.playQueue([makeTrack({ id: "b" })]);
			element.emit("playing");

			expect(heard).toEqual([{ listen: starts[0].listen, heard: 0.96 }]);
			expect(starts[1].listen).not.toBe(starts[0].listen);
		});

		it("measures a replay from its own start, not the listen before", async () => {
			const { player, playerStore, element, heard, starts } =
				await playing(0.5);

			element.paused = true;
			element.playedRanges = [[0, 0.5]];
			element.emit("ended");
			expect(playerStore.get().status).toBe("ended");

			player.play();
			element.duration = 0.5;

			// The reload starts fresh ranges; any played before `playing` waits.
			element.playedRanges = [[0, 0.125]];
			element.emit("seeked");
			element.emit("playing");
			played(element, [0, 0.5]);

			expect(starts.map((start) => start.reason)).toEqual(["select", "replay"]);
			expect(heard).toEqual([
				{ listen: starts[0].listen, heard: 0.5 },
				{ listen: starts[1].listen, heard: 0.125 },
				{ listen: starts[1].listen, heard: 0.5 },
			]);
		});

		it("measures a listen by its own track's length after the queue changes", async () => {
			const { player } = await loadEngine();
			const reports: { heard: number; duration: number }[] = [];

			player.onHeard(({ heard, duration }) =>
				reports.push({ heard, duration }),
			);
			player.playQueue([makeTrack({ id: "a", duration: 100_000 })]);

			// A stream reports no length, so the track's metadata gives it.
			const element = audio();
			element.duration = Number.POSITIVE_INFINITY;
			element.emit("playing");
			element.playedRanges = [[0, 10]];
			element.emit("timeupdate");

			element.playedRanges = [[0, 10.5]];
			player.playQueue([makeTrack({ id: "b", duration: 1000 })]);

			expect(reports).toEqual([
				{ heard: 10, duration: 100 },
				{ heard: 10.5, duration: 100 },
			]);
		});

		it("reports what played before a media error ends the listen", async () => {
			const { element, heard } = await playing(1);

			played(element, [0, 0.75]);

			// Played on, then failed with no way to recover.
			element.playedRanges = [[0, 0.96]];
			element.error = { code: 3 };
			element.emit("error");

			expect(seconds(heard)).toEqual([0.75, 0.96]);
		});

		it("reports nothing once stopped", async () => {
			const { player, element, heard } = await playing(1);

			element.playedRanges = [[0, 0.5]];
			player.stop();
			played(element, [0, 0.75]);

			expect(seconds(heard)).toEqual([0.5]);
		});
	});

	it("reports an ended track played again as a new start", async () => {
		const { player, playerStore } = await loadEngine();
		const reasons: string[] = [];

		player.onTrackStart((_, start) => reasons.push(start.reason));
		player.playQueue([makeTrack()]);
		audio().emit("playing");

		audio().paused = true;
		audio().emit("ended");
		expect(playerStore.get().status).toBe("ended");

		player.play();
		audio().emit("playing");

		expect(reasons).toEqual(["select", "replay"]);
		expect(audio().currentTime).toBe(0);
	});

	describe("expired media URLs", () => {
		function fail(element: FakeAudio) {
			element.error = { code: 2 };
			element.emit("error");
		}

		it("retries with the refreshed URL", async () => {
			const { player, playerStore } = await loadEngine();
			const fresh = makeTrack({ url: "https://cdn.example.org/new.mp3" });

			player.setTrackResolver(async () => fresh);
			player.playQueue([makeTrack()]);
			fail(audio());
			await flush();

			expect(audio().src).toBe(fresh.url);
			expect(audio().playCalls).toBe(2);
			expect(playerStore.get().queue[0].url).toBe(fresh.url);
		});

		it("keeps one listen across the refresh, counting replayed parts once", async () => {
			const { player } = await loadEngine();
			const fresh = makeTrack({ url: "https://cdn.example.org/new.mp3" });
			const reasons: string[] = [];
			const heard: number[] = [];

			player.onTrackStart((_, start) => reasons.push(start.reason));
			player.onHeard((report) => heard.push(report.heard));
			player.setTrackResolver(async () => fresh);
			player.playQueue([makeTrack()]);

			const element = audio();
			element.duration = 100;
			element.emit("playing");
			element.playedRanges = [[0, 96]];
			element.emit("timeupdate");

			fail(element);
			await flush();

			// The new source starts its ranges afresh, and plays from 0 again.
			element.emit("playing");
			element.playedRanges = [[0, 1]];
			element.emit("timeupdate");
			element.playedRanges = [[0, 97]];
			element.emit("timeupdate");

			expect(reasons).toEqual(["select"]);
			expect(heard).toEqual([96, 97]);
		});

		it("updates the lock screen from the refreshed record", async () => {
			const { player } = await loadEngine();
			const thumbnail = "https://example.org/cover.jpg";
			const fresh = makeTrack({
				url: "https://cdn.example.org/new.mp3",
				thumbnail,
				mature: true,
			});

			player.setTrackResolver(async () => fresh);
			player.playQueue([makeTrack({ thumbnail })]);
			expect(session.metadata?.artwork).toEqual([{ src: thumbnail }]);

			fail(audio());
			await flush();

			expect(session.metadata?.artwork).toEqual([]);
		});

		it("does not resume when the user paused during the refresh", async () => {
			const { player, playerStore } = await loadEngine();
			const refresh = deferred<Audio>();
			const fresh = makeTrack({ url: "https://cdn.example.org/new.mp3" });

			player.setTrackResolver(() => refresh.promise);
			player.playQueue([makeTrack()]);
			fail(audio());
			expect(playerStore.get().status).toBe("loading");

			player.pause();
			refresh.resolve(fresh);
			await flush();

			expect(audio().src).toBe(fresh.url);
			expect(audio().playCalls).toBe(1);
			expect(playerStore.get().status).toBe("paused");
		});

		it("shows the error when the refresh brings the same URL", async () => {
			const { player, playerStore } = await loadEngine();
			const track = makeTrack();

			player.setTrackResolver(async () => track);
			player.playQueue([track]);
			fail(audio());
			await flush();

			expect(playerStore.get().status).toBe("error");
		});
	});

	it("clears the lock-screen position when the track changes", async () => {
		const { player } = await loadEngine();

		player.playQueue([makeTrack({ id: "a" }), makeTrack({ id: "b" })]);
		audio().duration = 300;
		audio().currentTime = 200;
		audio().emit("seeked");
		expect(session.setPositionState).toHaveBeenLastCalledWith({
			duration: 300,
			playbackRate: 1,
			position: 200,
		});

		player.next();
		expect(session.setPositionState).toHaveBeenLastCalledWith();

		audio().duration = 60;
		audio().emit("durationchange");
		expect(session.setPositionState).toHaveBeenLastCalledWith({
			duration: 60,
			playbackRate: 1,
			position: 0,
		});
	});
});
