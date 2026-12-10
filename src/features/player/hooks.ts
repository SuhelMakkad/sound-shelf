import { useSelector } from "@tanstack/react-store";
import { useEffect } from "react";
import { player } from "./engine";
import {
	type PlayerState,
	type ProgressState,
	playerStore,
	progressStore,
	selectCurrentTrack,
} from "./store";

export function usePlayerState<S>(
	selector: (state: PlayerState) => S,
	compare?: (a: S, b: S) => boolean,
) {
	return useSelector(playerStore, selector, { compare });
}

export function useProgress<S>(selector: (state: ProgressState) => S) {
	return useSelector(progressStore, selector);
}

export function useCurrentTrack() {
	return usePlayerState(selectCurrentTrack);
}

export type TrackPlayback = "playing" | "loading" | "paused" | null;

/** How a given track relates to the player: current and playing, current and paused, or not current. */
export function useTrackPlayback(trackId: string): TrackPlayback {
	return usePlayerState((state) => {
		if (selectCurrentTrack(state)?.id !== trackId) return null;
		if (state.status === "playing") return "playing";
		if (state.status === "loading") return "loading";

		return "paused";
	});
}

function isTypingTarget(target: EventTarget | null) {
	if (!(target instanceof HTMLElement)) return false;
	if (target.isContentEditable) return true;

	const tag = target.tagName;
	if (tag === "TEXTAREA" || tag === "SELECT") return true;
	if (tag !== "INPUT") return false;

	const type = (target as HTMLInputElement).type;

	return (
		type !== "range" &&
		type !== "checkbox" &&
		type !== "radio" &&
		type !== "button"
	);
}

/**
 * Global keyboard shortcuts. Space toggles playback unless a control that
 * uses Space itself (buttons, links, inputs) has focus.
 */
export function usePlayerHotkeys() {
	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			if (
				event.defaultPrevented ||
				event.metaKey ||
				event.ctrlKey ||
				event.altKey
			)
				return;
			if (isTypingTarget(event.target)) return;

			const target = event.target instanceof Element ? event.target : null;

			// Menus, dialogs and listboxes own their keyboard interactions.
			if (target?.closest("[role='menu'], [role='dialog'], [role='listbox']"))
				return;

			const hasTrack = playerStore.get().index >= 0;
			const isControl = target?.closest(
				"button, a, input, [role='slider'], [role='button'], [role='tab']",
			);

			switch (event.key) {
				case " ":
				case "k":
					if (!hasTrack || (event.key === " " && isControl)) return;
					event.preventDefault();
					player.toggle();
					break;
				case "ArrowLeft":
					if (!hasTrack || isControl) return;
					event.preventDefault();
					if (event.shiftKey) player.previous();
					else player.seekBy(-5);
					break;
				case "ArrowRight":
					if (!hasTrack || isControl) return;
					event.preventDefault();
					if (event.shiftKey) player.next();
					else player.seekBy(5);
					break;
				case "m":
					if (!hasTrack) return;
					player.toggleMute();
					break;
				case "/": {
					const search = document.querySelector<HTMLInputElement>(
						"[data-global-search]",
					);
					if (!search) return;
					event.preventDefault();
					search.focus();
					search.select();
					break;
				}
			}
		}

		window.addEventListener("keydown", onKeyDown);

		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);
}
