import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_SCROLL_ID, keyScrollTop, scrollAppOnKey } from "../app-scroll";

const metrics = { scrollTop: 400, clientHeight: 800, scrollHeight: 3000 };

describe("keyScrollTop", () => {
	it.each([
		["ArrowDown", false, 440],
		["ArrowUp", false, 360],
		["PageDown", false, 1100],
		["PageUp", false, -300],
		[" ", false, 1100],
		[" ", true, -300],
		["Home", false, 0],
		["End", false, 2200],
	])("%s (shift: %s) goes to %d", (key, shiftKey, top) => {
		expect(keyScrollTop({ key, shiftKey }, metrics)).toBe(top);
	});

	it("ignores keys that don't scroll the page", () => {
		expect(keyScrollTop({ key: "ArrowLeft", shiftKey: false }, metrics)).toBe(
			null,
		);
		expect(keyScrollTop({ key: "a", shiftKey: false }, metrics)).toBe(null);
	});
});

describe("scrollAppOnKey", () => {
	let viewport: HTMLDivElement;
	let scrollTo: ReturnType<typeof vi.fn>;
	let reduceMotion: boolean;

	function press(
		key: string,
		options: KeyboardEventInit = {},
		target: Element = document.body,
	) {
		const event = new KeyboardEvent("keydown", {
			key,
			bubbles: true,
			cancelable: true,
			...options,
		});
		target.dispatchEvent(event);

		return event;
	}

	beforeEach(() => {
		viewport = document.createElement("div");
		viewport.id = APP_SCROLL_ID;
		Object.defineProperty(viewport, "scrollTop", { value: 400 });
		Object.defineProperty(viewport, "clientHeight", { value: 800 });
		Object.defineProperty(viewport, "scrollHeight", { value: 3000 });

		scrollTo = vi.fn();
		viewport.scrollTo = scrollTo as typeof viewport.scrollTo;
		document.body.append(viewport);

		reduceMotion = false;
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({ matches: reduceMotion })),
		);

		window.addEventListener("keydown", scrollAppOnKey);
	});

	afterEach(() => {
		window.removeEventListener("keydown", scrollAppOnKey);
		viewport.remove();
		vi.unstubAllGlobals();
	});

	it("scrolls the page smoothly when nothing has focus", () => {
		const event = press("PageDown");

		expect(event.defaultPrevented).toBe(true);
		expect(scrollTo).toHaveBeenCalledWith({ top: 1100, behavior: "smooth" });
	});

	it("leaves keys alone once focus is inside the page", () => {
		const button = document.createElement("button");
		viewport.append(button);

		const event = press("PageDown", {}, button);

		expect(event.defaultPrevented).toBe(false);
		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("leaves Space alone when the player has used it", () => {
		const togglePlayback = (event: KeyboardEvent) => event.preventDefault();
		window.removeEventListener("keydown", scrollAppOnKey);
		window.addEventListener("keydown", togglePlayback);
		window.addEventListener("keydown", scrollAppOnKey);

		press(" ");
		window.removeEventListener("keydown", togglePlayback);

		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("leaves browser shortcuts with modifiers alone", () => {
		press("ArrowDown", { altKey: true });
		press("End", { ctrlKey: true });
		press("End", { metaKey: true });

		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("jumps for held keys and under reduced motion", () => {
		press("ArrowDown", { repeat: true });
		expect(scrollTo).toHaveBeenLastCalledWith({ top: 440, behavior: "auto" });

		reduceMotion = true;
		press("Home");
		expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "auto" });
	});
});
