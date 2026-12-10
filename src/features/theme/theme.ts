import { createStore, useSelector } from "@tanstack/react-store";
import { useEffect } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "sound-shelf:theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

interface ThemeState {
	mode: ThemeMode;
	resolved: ResolvedTheme;
}

// Dark-first: the shell is prerendered dark and the inline script below
// corrects it before first paint.
export const themeStore = createStore<ThemeState>({
	mode: "system",
	resolved: "dark",
});

/**
 * Runs before React in <head> so the first paint already has the right theme.
 * Keep it in sync with `resolveTheme` and `applyTheme`.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var m=localStorage.getItem('${STORAGE_KEY}');if(m!=='light'&&m!=='dark')m='system';var d=m==='dark'||(m==='system'&&matchMedia('${DARK_QUERY}').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

function readMode(): ThemeMode {
	try {
		const stored = window.localStorage.getItem(STORAGE_KEY);

		return stored === "light" || stored === "dark" ? stored : "system";
	} catch {
		return "system";
	}
}

function resolveTheme(mode: ThemeMode): ResolvedTheme {
	if (mode !== "system") return mode;

	return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function applyTheme(resolved: ResolvedTheme) {
	const root = document.documentElement;

	root.classList.toggle("dark", resolved === "dark");
	root.style.colorScheme = resolved;
}

export function setThemeMode(mode: ThemeMode) {
	const resolved = resolveTheme(mode);

	themeStore.setState(() => ({ mode, resolved }));
	applyTheme(resolved);

	try {
		if (mode === "system") window.localStorage.removeItem(STORAGE_KEY);
		else window.localStorage.setItem(STORAGE_KEY, mode);
	} catch {
		// Storage disabled; the choice still applies for this visit.
	}
}

export function useTheme() {
	return useSelector(themeStore);
}

/** Syncs the store with storage and follows the OS theme in "system" mode. */
export function useThemeHydration() {
	useEffect(() => {
		const mode = readMode();
		themeStore.setState(() => ({ mode, resolved: resolveTheme(mode) }));

		const media = window.matchMedia(DARK_QUERY);

		function onChange() {
			if (themeStore.get().mode !== "system") return;

			const resolved = resolveTheme("system");
			themeStore.setState((state) => ({ ...state, resolved }));
			applyTheme(resolved);
		}

		media.addEventListener("change", onChange);

		return () => media.removeEventListener("change", onChange);
	}, []);
}
