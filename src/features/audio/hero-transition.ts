import { useRouter } from "@tanstack/react-router";
import {
	type MouseEvent,
	type RefObject,
	useEffect,
	useLayoutEffect,
} from "react";
import { useMotionPolicy } from "#/lib/motion-policy";

/**
 * Hero navigation to a track page: the artwork, title and creator the user
 * clicked morph into the same parts of the track page, while the rest of
 * the page cross-fades. It runs on the browser's View Transitions API, which
 * pairs elements by `view-transition-name`.
 *
 * A duplicate name cancels the whole transition, and the same track can be
 * on screen several times (two shelves, a row, the player). So no element
 * carries a name by default: a click names the parts inside its own source,
 * and the track page takes the names over once it has rendered.
 *
 * Mark a source's container with `data-hero-source`, and its parts (and the
 * track page's) with `data-hero` set to a `HeroPart`. Each part is named
 * once per container, so the first match wins.
 */
export type HeroPart = "art" | "title" | "creator";

let named: HTMLElement[] = [];
/** The hero navigation in flight: its track, and the path its link leads to. */
let arriving: { trackId: string; pathname: string } | null = null;

/**
 * The router's request for a view transition on the next navigation it
 * finishes loading. Links set it; the router clears it only when it starts
 * a transition.
 */
interface TransitionRequest {
	shouldViewTransition?: unknown;
}

function clearNames() {
	for (const element of named) {
		element.style.removeProperty("view-transition-name");
	}

	named = [];
}

function nameParts(container: Element) {
	const seen = new Set<string>();

	for (const element of container.querySelectorAll<HTMLElement>(
		"[data-hero]",
	)) {
		const part = element.dataset.hero;
		if (!part || seen.has(part)) continue;

		seen.add(part);
		element.style.setProperty("view-transition-name", `hero-${part}`);
		named.push(element);
	}
}

/**
 * Starts a hero navigation from the link the user clicked, naming the parts
 * of its `data-hero-source` container. Links use `useHeroLink`.
 */
export function beginHero(trackId: string, link: HTMLAnchorElement) {
	clearNames();
	arriving = null;

	const source = link.closest("[data-hero-source]");
	if (!source || !("startViewTransition" in document)) return;

	nameParts(source);
	arriving = { trackId, pathname: link.pathname };
}

/**
 * Hands the names over to the track page when the hero navigation lands
 * there, taking them back from sources that stay on screen (the player bar).
 */
export function landHero(trackId: string, target: Element) {
	if (arriving?.trackId !== trackId) return;

	arriving = null;
	clearNames();
	nameParts(target);
}

/**
 * Drops a hero navigation that can no longer morph, together with the
 * router's request for its transition. Left in place, that request would
 * animate whatever the router loads next, such as the page Back returns to.
 */
export function cancelHero(router: TransitionRequest) {
	if (!arriving) return;

	arriving = null;
	clearNames();
	router.shouldViewTransition = undefined;
}

/** A navigation that leads anywhere but the hero's page (Back, another link) cancels it. */
export function heroNavigationStarted(
	router: TransitionRequest,
	pathname: string,
) {
	if (arriving && arriving.pathname !== pathname) cancelHero(router);
}

/**
 * Whether a hero navigation is on its way. The page area skips its own
 * fade then: the view transition already moves the page.
 */
export function isHeroArriving() {
	return arriving !== null;
}

/**
 * Props for a link to a track page that should morph into it. Spread them
 * on every such `Link` inside a `data-hero-source` container.
 */
export function useHeroLink(trackId: string) {
	const { reduced } = useMotionPolicy();

	function onClick(event: MouseEvent<HTMLAnchorElement>) {
		// Modified clicks open a new tab or window; this page stays put.
		const opensElsewhere =
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey;

		if (reduced || event.defaultPrevented || opensElsewhere) return;

		beginHero(trackId, event.currentTarget);
	}

	// The router skips the transition where the browser has no support.
	return { viewTransition: !reduced, onClick };
}

/** Names the track page's hero parts when a hero navigation lands on it. */
export function useHeroTarget(
	target: RefObject<HTMLElement | null>,
	trackId: string,
) {
	// Runs in the commit, before the browser captures the new page.
	useLayoutEffect(() => {
		if (target.current) landHero(trackId, target.current);
	}, [target, trackId]);
}

/**
 * Cancels a hero navigation that cannot finish as one. Mount once, inside
 * the router, where `pagePending` says the page area shows a loading
 * skeleton.
 */
export function useHeroLifecycle(pagePending: boolean) {
	const router = useRouter();

	useEffect(() => {
		const stopNavigating = router.subscribe("onBeforeNavigate", (event) =>
			heroNavigationStarted(router, event.toLocation.pathname),
		);
		// Resolved without landing: an error, a not-found page, a redirect.
		const stopResolving = router.subscribe("onResolved", () =>
			cancelHero(router),
		);

		return () => {
			stopNavigating();
			stopResolving();
		};
	}, [router]);

	// A skeleton replaced the clicked source before the browser could capture
	// it, so there is nothing to morph from: the ordinary entrance runs instead.
	useLayoutEffect(() => {
		if (pagePending) cancelHero(router);
	}, [pagePending, router]);
}
