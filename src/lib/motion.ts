import type { Transition } from "motion/react";

/**
 * The app's motion vocabulary. Calm by default: short, ease-out, no bounce.
 * Durations are in seconds, Motion's unit; styles.css mirrors the ones CSS
 * uses as `--duration-*` and `--ease-*`.
 */
export const duration = {
	/** Press feedback and the quickest exits. */
	fast: 0.12,
	/** Icon and text swaps. */
	swap: 0.15,
	/** Content arriving: a page, a loaded region, a new row. */
	reveal: 0.18,
	/** Surfaces that slide into place, like the player dock. */
	dock: 0.32,
	/** The like heart's pop. */
	like: 0.28,
	/** The longest fade when the user asked for reduced motion. */
	reducedFade: 0.08,
} as const;

export const ease = {
	/** Arrivals and position changes. */
	out: [0.22, 1, 0.36, 1],
	/** Departures: start slow, get out of the way. */
	in: [0.4, 0, 1, 1],
} as const;

/** Travel in pixels. Frequent motion barely moves; rarer motion moves a little more. */
export const distance = {
	swap: 4,
	row: 6,
	page: 8,
} as const;

export const spring = {
	/** A selection pill sliding between tabs: quick, settles without overshoot. */
	pill: { type: "spring", stiffness: 500, damping: 45, mass: 1 },
	/** Artwork easing between playing and paused sizes. */
	artwork: { type: "spring", stiffness: 260, damping: 30 },
} satisfies Record<string, Transition>;

export const transition = {
	reveal: { duration: duration.reveal, ease: ease.out },
	exit: { duration: duration.fast, ease: ease.in },
	/** Replaces any fade under reduced motion. */
	reducedFade: { duration: duration.reducedFade, ease: "linear" },
} satisfies Record<string, Transition>;

/** How many appended rows get an entrance, and the offset between them. */
export const stagger = {
	limit: 8,
	step: 0.02,
} as const;
