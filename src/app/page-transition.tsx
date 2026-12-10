import { useRouterState } from "@tanstack/react-router";
import * as m from "motion/react-m";
import { type ReactNode, useState } from "react";
import { distance, transition } from "#/lib/motion";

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

/**
 * Fades each new page, or a page replacing its skeleton, into place. Enter
 * only: the old page leaves at once, so nothing stale stays mounted. The
 * first render is the prerendered shell and must not animate.
 */
export function PageTransition({ children }: { children: ReactNode }) {
	const pageKey = useRouterState({ select: selectPageKey });
	const [shown, setShown] = useState({ key: pageKey, changed: false });

	if (shown.key !== pageKey) setShown({ key: pageKey, changed: true });

	return (
		<m.div
			key={pageKey}
			initial={shown.changed ? { opacity: 0, y: distance.page } : false}
			animate={{ opacity: 1, y: 0 }}
			transition={transition.reveal}
		>
			{children}
		</m.div>
	);
}
