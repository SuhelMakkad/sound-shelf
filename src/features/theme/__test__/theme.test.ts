import { afterEach, describe, expect, it, vi } from "vitest";
import { setThemeMode, THEME_INIT_SCRIPT } from "../theme";

const root = document.documentElement;

afterEach(() => {
	vi.unstubAllGlobals();
	localStorage.clear();
	root.classList.remove("dark");
	root.style.removeProperty("color-scheme");
});

describe("theme before hydration", () => {
	it("starts a new listener in dark mode even on a light device", () => {
		vi.stubGlobal("matchMedia", () => ({ matches: false }));
		new Function(THEME_INIT_SCRIPT)();
		expect(root.classList.contains("dark")).toBe(true);
		expect(root.style.colorScheme).toBe("dark");
	});

	it("honors the saved choice, including an explicit system preference", () => {
		let darkDevice = true;
		vi.stubGlobal("matchMedia", () => ({ matches: darkDevice }));
		setThemeMode("light");
		root.classList.add("dark");
		new Function(THEME_INIT_SCRIPT)();
		expect(root.classList.contains("dark")).toBe(false);

		setThemeMode("system");
		expect(root.classList.contains("dark")).toBe(true);
		darkDevice = false;
		new Function(THEME_INIT_SCRIPT)();
		expect(root.classList.contains("dark")).toBe(false);
		expect(root.style.colorScheme).toBe("light");
	});
});
