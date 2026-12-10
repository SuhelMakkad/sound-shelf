import { useEffect } from "react";

/**
 * The page scrolls inside the app's scroll area, not the window. The router
 * finds that element by this id to restore and reset its scroll position.
 */
export const APP_SCROLL_ID = "app-scroll";

export const APP_SCROLL_SELECTOR = `[data-scroll-restoration-id="${APP_SCROLL_ID}"]`;

/** Arrow keys move the page this far, as browsers do. */
const LINE_STEP = 40;
/** Page keys and Space move it by this share of the visible height. */
const PAGE_FRACTION = 0.875;

type ScrollMetrics = Pick<
	HTMLElement,
	"scrollTop" | "clientHeight" | "scrollHeight"
>;

/** Where a key takes the page, or null for keys that don't scroll it. */
export function keyScrollTop(
	event: Pick<KeyboardEvent, "key" | "shiftKey">,
	{ scrollTop, clientHeight, scrollHeight }: ScrollMetrics,
): number | null {
	const page = clientHeight * PAGE_FRACTION;

	switch (event.key) {
		case "ArrowDown":
			return scrollTop + LINE_STEP;
		case "ArrowUp":
			return scrollTop - LINE_STEP;
		case "PageDown":
			return scrollTop + page;
		case "PageUp":
			return scrollTop - page;
		case " ":
			return event.shiftKey ? scrollTop - page : scrollTop + page;
		case "Home":
			return 0;
		case "End":
			return scrollHeight - clientHeight;
		default:
			return null;
	}
}

/**
 * With nothing focused, browsers send scroll keys to the window, which no
 * longer scrolls; this moves the app's scroll area instead. Once focus is
 * inside the area, the browser scrolls it natively and this stays out.
 */
export function scrollAppOnKey(event: KeyboardEvent) {
	if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey)
		return;

	const target = event.target;
	if (target !== document.body && target !== document.documentElement) return;

	const viewport = document.getElementById(APP_SCROLL_ID);
	if (!viewport) return;

	const top = keyScrollTop(event, viewport);
	if (top === null) return;

	const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

	event.preventDefault();
	// A held key jumps: each repeat would restart a smooth scroll part-way.
	viewport.scrollTo({
		top,
		behavior: reduce || event.repeat ? "auto" : "smooth",
	});
}

/**
 * Keyboard scrolling for the page. Mount after the player's hotkeys, so
 * Space scrolls only when it hasn't toggled playback.
 */
export function useAppScrollKeys() {
	useEffect(() => {
		window.addEventListener("keydown", scrollAppOnKey);

		return () => window.removeEventListener("keydown", scrollAppOnKey);
	}, []);
}
