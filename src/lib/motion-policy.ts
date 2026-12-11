import { useSyncExternalStore } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

let ready = false;
const listeners = new Set<() => void>();

/** Whether Motion's features have arrived; see `useMotionPolicy`. */
export function isMotionReady() {
	return ready;
}

function markReady() {
	ready = true;

	for (const listener of listeners) listener();
}

/** Whether the user asks for reduced motion right now. */
export function prefersReducedMotion() {
	return window.matchMedia(REDUCED_MOTION).matches;
}

function subscribeToReducedMotion(listener: () => void) {
	const query = window.matchMedia(REDUCED_MOTION);
	query.addEventListener("change", listener);

	return () => query.removeEventListener("change", listener);
}

function subscribe(listener: () => void) {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
}

/**
 * Downloads Motion's features for `LazyMotion`. Effects count as ready one
 * task later, once `LazyMotion` has registered the features from this same
 * promise, so nothing mounts with an entrance it cannot play.
 */
export function loadMotionFeatures() {
	const features = import("./motion-features").then((module) => module.default);

	features.then(
		() => setTimeout(markReady),
		() => {},
	);

	return features;
}

/**
 * How effects may animate right now.
 *
 * - `ready`: Motion's features have arrived. Before that, `m` components hold
 *   their `initial` styles, so entrances must render in place instead. If the
 *   download fails, the app stays complete, just static.
 * - `reduced`: the user asked for reduced motion. Motion already drops
 *   movement and scaling; effects also shorten fades to `duration.reducedFade`.
 */
export function useMotionPolicy() {
	const isReady = useSyncExternalStore(subscribe, isMotionReady, () => false);
	// Follows the setting live; Motion's own hook reads it once per mount.
	const reduced = useSyncExternalStore(
		subscribeToReducedMotion,
		prefersReducedMotion,
		() => false,
	);

	return { ready: isReady, reduced };
}
