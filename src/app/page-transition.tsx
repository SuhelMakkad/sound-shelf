import { useRouterState } from "@tanstack/react-router";
import * as m from "motion/react-m";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { createRouteFocus } from "#/app/route-focus";
import {
	isHeroArriving,
	useHeroLifecycle,
} from "#/features/audio/hero-transition";
import { distance, transition } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";

/**
 * Identifies what the page area shows: the deepest match's path, and
 * whether that match is still loading (its skeleton) or ready. Search-only
 * changes, like filters or library tabs, keep the same key.
 */
function selectPageKey(state: {
	matches: { pathname: string; status: string }[];
}) {
	const leaf = state.matches.at(-1);
	if (!leaf) return "";

	return `${leaf.pathname}:${leaf.status === "pending" ? "pending" : "ready"}`;
}

function selectLeafPath(state: { matches: { pathname: string }[] }) {
	return state.matches.at(-1)?.pathname ?? "";
}

/**
 * Hands focus to each new page once it renders, rather than its skeleton
 * (see route-focus.ts). Runs in the commit, so a hero navigation's view
 * transition captures the new page with focus already in place.
 */
function useRouteFocus(ready: boolean) {
	const path = useRouterState({ select: selectLeafPath });
	const [update] = useState(() =>
		createRouteFocus(() => document.getElementById("main")),
	);

	useLayoutEffect(() => update(path, ready), [update, path, ready]);
}

/**
 * Fades each new page, or a page replacing its skeleton, into place. Enter
 * only: the old page leaves at once, so nothing stale stays mounted. The
 * first render is the prerendered shell and must not animate.
 */
export function PageTransition({ children }: { children: ReactNode }) {
	const pageKey = useRouterState({ select: selectPageKey });
	const pending = pageKey.endsWith(":pending");
	const [shown, setShown] = useState({ key: pageKey, changed: false });
	const { ready, reduced } = useMotionPolicy();
	// A hero navigation animates the page as a view transition, unless a
	// skeleton shows first, which cancels it (see useHeroLifecycle).
	const animate = ready && shown.changed && (pending || !isHeroArriving());

	useHeroLifecycle(pending);
	useRouteFocus(!pending);

	if (shown.key !== pageKey) setShown({ key: pageKey, changed: true });

	return (
		<m.div
			key={pageKey}
			initial={animate ? { opacity: 0, y: distance.page } : false}
			animate={{ opacity: 1, y: 0 }}
			transition={reduced ? transition.reducedFade : transition.reveal}
		>
			{children}
		</m.div>
	);
}
