/**
 * Wires app-wide analytics: a page view for every page the router shows,
 * and the listening journey from the player engine. Events that belong to
 * one control (likes, copies, searches) are sent where that control lives.
 * See lib/analytics for the event names and parameters.
 */
import { player } from "#/features/player/engine";
import { playerStore, selectCurrentTrack } from "#/features/player/store";
import {
	listName,
	setGtagPage,
	type TrackParams,
	trackEvent,
	trackParams,
} from "#/lib/analytics";
import {
	getRateLimitCooldownId,
	getRateLimitRemaining,
	subscribeRateLimit,
} from "#/lib/openverse";

/* ------------------------------- Page views ------------------------------ */

/** Readable page types for route ids, for grouping in reports. */
const PAGE_TYPES: Record<string, string> = {
	"/": "discover",
	"/search": "search",
	"/audio/$id": "track",
	"/library": "library",
	"/ai": "ai",
};

const DEFAULT_TITLE = "Sound Shelf";

export interface PageMatch {
	routeId: string;
	status: string;
	meta?: unknown;
	/** Set on the root match when no route matched the URL at all. */
	_notFound?: boolean;
}

function titleOf(meta: unknown) {
	if (!Array.isArray(meta)) return null;

	for (const entry of meta) {
		if (entry && typeof entry.title === "string") return entry.title as string;
	}

	return null;
}

/**
 * What a page view says about the matched page: its title as the router's
 * head would set it (the deepest route with one wins), and its type.
 */
export function describePage(matches: readonly PageMatch[]) {
	let title: string | null = null;

	for (let i = matches.length - 1; i >= 0 && !title; i--) {
		title = titleOf(matches[i].meta);
	}

	const leaf = matches.at(-1);
	const pageType = matches.some(
		(match) => match.status === "notFound" || match._notFound,
	)
		? "not_found"
		: matches.some((match) => match.status === "error")
			? "error"
			: (PAGE_TYPES[leaf?.routeId ?? ""] ?? leaf?.routeId ?? "unknown");

	return { title: title ?? DEFAULT_TITLE, pageType };
}

/** The address a page view reports: the page without its #fragment. */
export function pageLocation(href: string) {
	const url = new URL(href);
	url.hash = "";

	return url.href;
}

/** What page views need of the router; the app's router has it. */
export interface PageViewRouter {
	subscribe(event: "onLoad" | "onResolved", listener: () => void): () => void;
	readonly state: { readonly matches: readonly PageMatch[] };
}

/**
 * Sends a page view each time the router lands on a new address, path or
 * query: filters and library tabs are pages users choose, and they are
 * shareable URLs. Reloads of the same address (an invalidate, a retry) and
 * #fragment jumps are not new pages.
 *
 * `onLoad` fires as a page's matches are committed, before it renders, so
 * the page view comes before anything the page reports as it mounts (a
 * search, say); `onResolved`, which follows, is a safety net. Call this as
 * the router is created, before its first load, so no load is missed.
 */
export function trackPageViews(router: PageViewRouter) {
	let lastPage: { location: string; title: string } | undefined;

	function report() {
		const location = pageLocation(window.location.href);
		const { title, pageType } = describePage(router.state.matches);
		if (location === lastPage?.location) {
			// A successful retry can replace the fallback title at the same URL.
			// Keep the original referrer and the single view for this visit.
			if (title !== lastPage.title) {
				setGtagPage({ page_title: title });
				lastPage.title = title;
			}
			return;
		}

		const page = {
			page_title: title,
			page_location: location,
			// The first page's is the document's, the visit's source; passing
			// it here redacts it like every other address.
			page_referrer: lastPage?.location ?? document.referrer,
		};

		setGtagPage(page);
		trackEvent("page_view", { ...page, page_type: pageType });

		lastPage = { location, title };
	}

	const unsubscribers = [
		router.subscribe("onLoad", report),
		router.subscribe("onResolved", report),
	];

	return () => {
		for (const unsubscribe of unsubscribers) unsubscribe();
	};
}

// The router can catch the previous match's error again during a retry.
// A second failed request creates a new error, even with the same message.
const reportedErrors = new WeakSet<object>();

export function trackRouteException(error: unknown) {
	if (error !== null && typeof error === "object") {
		if (reportedErrors.has(error)) return;
		reportedErrors.add(error);
	}

	trackEvent("exception", {
		description: error instanceof Error ? error.message : String(error),
		fatal: false,
	});
}

/* -------------------------------- Listening ------------------------------ */

const PROGRESS_MILESTONES = [25, 50, 75];

/** Heard this share of a track, it counts as heard in full. */
const COMPLETE_PERCENT = 95;

interface Listen {
	/** The engine's id for this start, which its heard reports carry. */
	id: number;
	params: TrackParams;
	reported: Set<number>;
	completed: boolean;
}

/**
 * Reports the listening journey: each listen's start, how much of the track
 * is heard (25/50/75% and complete, once per listen) and playback errors.
 * Returns a cleanup.
 *
 * A listen is what the engine reports as a start: each track it plays, and
 * an ended track played again. Repeat-one keeps one listen as it loops.
 * Progress is the share of the track the engine reports as heard: the parts
 * reached by playing it, so seeking ahead never counts.
 */
export function startPlayerAnalytics() {
	let listen: Listen | null = null;
	let lastStatus = playerStore.get().status;

	const stopStarts = player.onTrackStart((track, start) => {
		const params = trackParams(track);
		listen = {
			id: start.listen,
			params,
			reported: new Set(),
			completed: false,
		};

		trackEvent("audio_start", {
			...params,
			list_name: listName(start.context),
			start_reason: start.reason,
			queue_position: start.index + 1,
			queue_length: start.queueLength,
		});
	});

	const stopHeard = player.onHeard(({ listen: id, heard, duration }) => {
		if (!listen || id !== listen.id || duration <= 0) return;

		const percent = (heard / duration) * 100;

		for (const milestone of PROGRESS_MILESTONES) {
			if (percent < milestone || listen.reported.has(milestone)) continue;

			listen.reported.add(milestone);
			trackEvent("audio_progress", { ...listen.params, percent: milestone });
		}

		if (percent >= COMPLETE_PERCENT && !listen.completed) {
			listen.completed = true;
			trackEvent("audio_complete", listen.params);
		}
	});

	const errors = playerStore.subscribe((state) => {
		const failed = state.status === "error" && lastStatus !== "error";
		lastStatus = state.status;

		const track = selectCurrentTrack(state);
		if (!failed || !track) return;

		trackEvent("audio_error", {
			...trackParams(track),
			error_message: state.error ?? "Unknown error",
		});
	});

	return () => {
		stopStarts();
		stopHeard();
		errors.unsubscribe();
	};
}

/* ------------------------------- Rate limit ------------------------------ */

// The cooldown outlives React subscriptions, including a Strict Mode remount.
let reportedCooldownId = 0;

/** Reports each continuous cooldown once, even if the first loader hit it. */
export function startRateLimitAnalytics() {
	function report() {
		const id = getRateLimitCooldownId();
		if (!id || id === reportedCooldownId) return;

		reportedCooldownId = id;
		trackEvent("rate_limited", { cooldown_seconds: getRateLimitRemaining() });
	}

	const unsubscribe = subscribeRateLimit(report);
	report();
	return unsubscribe;
}
