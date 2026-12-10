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
/** The track a hero navigation is heading to, until its page lands. */
let arrivingId: string | null = null;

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

function beginHero(trackId: string, source: Element | null) {
	clearNames();
	arrivingId = null;

	if (!source || !("startViewTransition" in document)) return;

	nameParts(source);
	arrivingId = trackId;
}

/**
 * Whether a hero navigation is on its way. The page area skips its own
 * fade then: the view transition already moves the page.
 */
export function isHeroArriving() {
	return arrivingId !== null;
}

/**
 * Props for a link to a track page that should morph into it. Spread them
 * on every such `Link` inside a `data-hero-source` container.
 */
export function useHeroLink(trackId: string) {
	const { reduced } = useMotionPolicy();

	function onClick(event: MouseEvent<HTMLElement>) {
		// Modified clicks open a new tab or window; this page stays put.
		const opensElsewhere =
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey;

		if (reduced || event.defaultPrevented || opensElsewhere) return;

		beginHero(trackId, event.currentTarget.closest("[data-hero-source]"));
	}

	// The router skips the transition where the browser has no support.
	return { viewTransition: !reduced, onClick };
}

/**
 * Names the track page's hero parts when a hero navigation lands on it.
 * Runs before the browser captures the new page, and first takes the names
 * back from sources that stay on screen, like the player bar.
 */
export function useHeroTarget(
	target: RefObject<HTMLElement | null>,
	trackId: string,
) {
	useLayoutEffect(() => {
		if (arrivingId !== trackId || !target.current) return;

		arrivingId = null;
		clearNames();
		nameParts(target.current);
	}, [target, trackId]);
}

/**
 * Ends a hero navigation that never reached its track page (an error, a
 * redirect, a newer navigation), so a source that stays on screen does not
 * keep its names. Mount once, inside the router.
 */
export function useHeroCleanup() {
	const router = useRouter();

	useEffect(
		() =>
			router.subscribe("onResolved", () => {
				if (arrivingId === null) return;

				arrivingId = null;
				clearNames();
			}),
		[router],
	);
}
