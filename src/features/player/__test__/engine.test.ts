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
	currentTime = 0;
	duration = Number.NaN;
	volume = 1;
	muted = false;
	loop = false;
	playbackRate = 1;
	preload = "";
	error: { code: number } | null = null;
	buffered = { length: 0, end: () => 0 };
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
	}

	getAttribute(name: string) {
		return name === "src" ? this.#src : null;
	}

	removeAttribute(name: string) {
		if (name === "src") this.#src = null;
	}

	load() {}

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
