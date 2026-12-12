import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteError } from "#/components/feedback/route-error";
import type { HeardReport } from "#/features/player/engine";
import type { PlayerState } from "#/features/player/store";
import {
	type Audio,
	resetRateLimit,
	startRateLimitCooldown,
} from "#/lib/openverse";
import { makeTrack } from "#/test/fixtures";
import type { PageMatch } from "../analytics";

const trackEvent = vi.fn();
const setGtagPage = vi.fn();
const startListeners = new Set<(track: Audio, start: unknown) => void>();
const heardListeners = new Set<(report: HeardReport) => void>();

vi.mock("#/lib/analytics", async (importOriginal) => ({
	...(await importOriginal<typeof import("#/lib/analytics")>()),
	trackEvent: (...args: unknown[]) => trackEvent(...args),
	setGtagPage: (...args: unknown[]) => setGtagPage(...args),
}));

// The listening analytics only needs the engine's start and heard reports.
vi.mock("#/features/player/engine", () => ({
	player: {
		onTrackStart(listener: (track: Audio, start: unknown) => void) {
			startListeners.add(listener);
			return () => startListeners.delete(listener);
		},
		onHeard(listener: (report: HeardReport) => void) {
			heardListeners.add(listener);
			return () => heardListeners.delete(listener);
		},
	},
}));

const {
	describePage,
	pageLocation,
	startPlayerAnalytics,
	startRateLimitAnalytics,
	trackPageViews,
	trackRouteException,
} = await import("../analytics");
const { playerStore, INITIAL_PLAYER_STATE } = await import(
	"#/features/player/store"
);

describe("describePage", () => {
	const root = {
		routeId: "__root__",
		status: "success",
		meta: [{ charSet: "utf-8" }, { title: "Sound Shelf · Free music" }],
	};

	it("uses the deepest title and names the page type", () => {
		expect(
			describePage([
				root,
				{
					routeId: "/audio/$id",
					status: "success",
					meta: [{ title: "Rain · Sound Shelf" }],
				},
			]),
		).toEqual({ title: "Rain · Sound Shelf", pageType: "track" });
	});

	it("falls back to the root title", () => {
		expect(
			describePage([root, { routeId: "/library", status: "success" }]),
		).toEqual({ title: "Sound Shelf · Free music", pageType: "library" });
	});

	it("marks missing and failed pages", () => {
		expect(
			describePage([root, { routeId: "/audio/$id", status: "notFound" }])
				.pageType,
		).toBe("not_found");
		expect(describePage([{ ...root, _notFound: true }]).pageType).toBe(
			"not_found",
		);
		expect(
			describePage([root, { routeId: "/search", status: "error" }]).pageType,
		).toBe("error");
	});
});

describe("pageLocation", () => {
	it("drops the fragment and keeps the query", () => {
		expect(pageLocation("https://example.org/search?q=rain#main")).toBe(
			"https://example.org/search?q=rain",
		);
	});
});

describe("trackPageViews", () => {
	type Listener = () => void;

	function fakeRouter(matches: PageMatch[]) {
		const listeners = new Map<string, Set<Listener>>();

		return {
			state: { matches },
			subscribe(event: "onLoad" | "onResolved", listener: Listener) {
				const set = listeners.get(event) ?? new Set();
				set.add(listener);
				listeners.set(event, set);

				return () => set.delete(listener);
			},
			emit(event: "onLoad" | "onResolved") {
				for (const listener of listeners.get(event) ?? []) listener();
			},
		};
	}

	function views() {
		return trackEvent.mock.calls
			.filter(([event]) => event === "page_view")
			.map(([, params]) => params);
	}

	beforeEach(() => {
		trackEvent.mockClear();
		setGtagPage.mockClear();
	});

	it("reports each new address once, with the previous page as referrer", () => {
		const router = fakeRouter([
			{ routeId: "__root__", status: "success", meta: [{ title: "Home" }] },
		]);
		const stop = trackPageViews(router);

		window.history.replaceState(null, "", "/");
		router.emit("onLoad");
		router.emit("onResolved");

		window.history.pushState(null, "", "/#main");
		router.emit("onLoad");

		router.state.matches = [
			{ routeId: "__root__", status: "success" },
			{ routeId: "/search", status: "success", meta: [{ title: "Rain" }] },
		];
		window.history.pushState(null, "", "/search?q=rain");
		router.emit("onLoad");
		router.emit("onResolved");
		stop();

		expect(views()).toEqual([
			{
				page_title: "Home",
				page_location: "http://localhost:3000/",
				// The document's own referrer, empty here.
				page_referrer: "",
				page_type: "__root__",
			},
			{
				page_title: "Rain",
				page_location: "http://localhost:3000/search?q=rain",
				page_referrer: "http://localhost:3000/",
				page_type: "search",
			},
		]);
	});

	it("counts actual failures and refreshes the title after a successful retry", async () => {
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		vi.stubGlobal("scrollTo", vi.fn());
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const loader = vi
			.fn()
			.mockRejectedValueOnce(new Error("Unavailable"))
			.mockRejectedValueOnce(new Error("Unavailable"))
			.mockResolvedValue("Rain");
		const router = createRouter({
			history: createMemoryHistory({ initialEntries: ["/"] }),
			routeTree: createRootRoute({
				loader,
				head: ({ match }) => ({
					meta: [{ title: match.loaderData ?? "Track" }],
				}),
				component: () => createElement("h1", null, "Rain"),
			}),
			defaultErrorComponent: RouteError,
			defaultOnCatch: trackRouteException,
		});
		const stop = trackPageViews(router);
		const container = document.createElement("div");
		const root = createRoot(container, { onCaughtError: () => {} });
		const failures = () =>
			trackEvent.mock.calls.filter(([name]) => name === "exception");

		async function retry() {
			const button = container.querySelector("button");
			expect(button?.textContent).toContain("Try again");
			await act(async () => button?.click());
		}

		try {
			await act(async () => {
				root.render(
					createElement(
						StrictMode,
						null,
						createElement(RouterProvider, { router }),
					),
				);
			});
			expect(failures()).toHaveLength(1);
			await retry();
			expect(failures()).toHaveLength(2);
			await retry();

			expect(loader).toHaveBeenCalledTimes(3);
			expect(container.textContent).toContain("Rain");
			expect(failures()).toHaveLength(2);
			expect(views()).toHaveLength(1);
			expect(setGtagPage.mock.calls).toEqual([
				[expect.objectContaining({ page_title: "Track" })],
				[{ page_title: "Rain" }],
			]);
		} finally {
			stop();
			await act(async () => root.unmount());
			vi.unstubAllGlobals();
		}
	});
});

describe("startRateLimitAnalytics", () => {
	let stop: () => void;

	beforeEach(() => {
		trackEvent.mockClear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		stop();
		resetRateLimit();
		vi.useRealTimers();
	});

	it("picks up an early 429 without repeating it on remount", () => {
		startRateLimitCooldown(60);
		vi.advanceTimersByTime(2000);
		stop = startRateLimitAnalytics();
		stop();
		stop = startRateLimitAnalytics();
		expect(trackEvent.mock.calls).toEqual([
			["rate_limited", { cooldown_seconds: 58 }],
		]);
	});

	it("counts extensions once and a new cooldown even before the old timer fires", () => {
		stop = startRateLimitAnalytics();
		startRateLimitCooldown(2);
		vi.advanceTimersByTime(5);
		startRateLimitCooldown(2);
		startRateLimitCooldown(5);
		vi.advanceTimersByTime(5000);
		startRateLimitCooldown(3);
		vi.runAllTimers();

		expect(trackEvent.mock.calls).toEqual([
			["rate_limited", { cooldown_seconds: 2 }],
			["rate_limited", { cooldown_seconds: 3 }],
		]);
	});
});

describe("startPlayerAnalytics", () => {
	const track = makeTrack({ id: "a", title: "Rain" });
	let stop: () => void;

	function setPlayer(patch: Partial<PlayerState>) {
		playerStore.setState((state) => ({ ...state, ...patch }));
	}

	let listen = 0;

	function start(reason = "select") {
		listen += 1;
		setPlayer({ queue: [track], index: 0, status: "playing" });

		for (const listener of startListeners) {
			listener(track, {
				reason,
				index: 0,
				queueLength: 1,
				context: "Search · rain",
				listen,
			});
		}
	}

	/** The engine's report: seconds of a 100 s track heard so far. */
	function hear(heard: number, of = listen) {
		for (const listener of heardListeners)
			listener({ listen: of, heard, duration: 100 });
	}

	function sent(name: string) {
		return trackEvent.mock.calls.filter(([event]) => event === name);
	}

	beforeEach(() => {
		trackEvent.mockClear();
		playerStore.setState(() => INITIAL_PLAYER_STATE);
		stop = startPlayerAnalytics();
	});

	afterEach(() => stop());

	it("reports a start with its list, reason and queue position", () => {
		start("auto");

		expect(sent("audio_start")).toEqual([
			[
				"audio_start",
				expect.objectContaining({
					track_id: "a",
					track_title: "Rain",
					list_name: "Search",
					start_reason: "auto",
					queue_position: 1,
					queue_length: 1,
				}),
			],
		]);
	});

	it("reports milestones and completion by share heard, once each", () => {
		start();
		hear(20);

		expect(sent("audio_progress")).toHaveLength(0);

		hear(30);
		hear(80);

		expect(sent("audio_progress").map(([, params]) => params.percent)).toEqual([
			25, 50, 75,
		]);
		expect(sent("audio_complete")).toHaveLength(0);

		hear(95);
		hear(100);

		expect(sent("audio_progress")).toHaveLength(3);
		expect(sent("audio_complete")).toHaveLength(1);
	});

	it("measures each start as its own listen", () => {
		start();
		hear(100);
		start("replay");
		hear(30);

		expect(
			sent("audio_start").map(([, params]) => params.start_reason),
		).toEqual(["select", "replay"]);
		expect(sent("audio_progress")).toHaveLength(4);
		expect(sent("audio_complete")).toHaveLength(1);
	});

	it("credits each report to its own listen, whatever is playing now", () => {
		hear(80, 0);
		start();

		// The next track is already in the store when the last report lands.
		setPlayer({ queue: [track, makeTrack({ id: "b" })], index: 1 });
		hear(96);

		// A report for some other listen is not this one's.
		hear(80, listen + 1);

		expect(sent("audio_progress")).toHaveLength(3);
		expect(sent("audio_complete")).toHaveLength(1);
	});

	it("reports a playback error once as it happens", () => {
		start();
		setPlayer({
			status: "error",
			error: "A network error stopped this track.",
		});
		setPlayer({ repeat: "all" });

		expect(sent("audio_error")).toEqual([
			[
				"audio_error",
				expect.objectContaining({
					track_id: "a",
					error_message: "A network error stopped this track.",
				}),
			],
		]);
	});
});
