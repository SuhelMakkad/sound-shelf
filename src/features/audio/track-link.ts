import type { MouseEvent } from "react";
import { trackEvent } from "#/lib/analytics";
import { useHeroLink } from "./hero-transition";

/**
 * Reports that a track page was opened from a kind of list, such as
 * "Search", "Related" or "Player".
 */
export function trackTrackSelected(trackId: string, list: string) {
	trackEvent("select_content", {
		content_type: "track",
		content_id: trackId,
		list_name: list,
	});
}

/**
 * Props for a link to a track page: the hero transition (see useHeroLink),
 * and the `select_content` event for the list it is in.
 */
export function useTrackLink(trackId: string, list: string) {
	const hero = useHeroLink(trackId);

	function onClick(event: MouseEvent<HTMLAnchorElement>) {
		hero.onClick(event);
		trackTrackSelected(trackId, list);
	}

	return { viewTransition: hero.viewTransition, onClick };
}
