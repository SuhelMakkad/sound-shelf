/**
 * Route focus handoff. A link that navigates usually unmounts with the old
 * page, and focus falls back to `<body>`: screen-reader and keyboard users
 * lose their place. After each navigation to a new page, focus moves to that
 * page's heading, or to `main` when it has none.
 *
 * Only a change of path counts: search-only changes, like library tabs or
 * search filters, keep focus where it is. Focus never moves for the first
 * page, and never by scrolling, so scroll restoration still decides where
 * the page sits, Back and Forward included.
 */

/** Marks the element route focus moved to, so CSS can drop its ring. */
export const ROUTE_FOCUS_ATTRIBUTE = "data-route-focus";

/** Input types that take no typing; any other input is a text field. */
const UNTYPED_INPUTS = new Set([
	"button",
	"checkbox",
	"color",
	"file",
	"hidden",
	"image",
	"radio",
	"range",
	"reset",
	"submit",
]);

/** Whether focus is nowhere in particular, as after its element unmounts. */
function isLost(element: Element | null) {
	return (
		!element ||
		element === document.body ||
		element === document.documentElement ||
		!element.isConnected
	);
}

/** Whether the user may be typing here, like the header's search box. */
function isTextField(element: Element | null) {
	if (element instanceof HTMLTextAreaElement) return true;
	if (element instanceof HTMLInputElement)
		return !UNTYPED_INPUTS.has(element.type);

	return element instanceof HTMLElement && element.isContentEditable;
}

/**
 * Focuses an element that isn't a control, without scrolling. It stays
 * focusable only while it holds focus, so clicks and Tab pass it by.
 */
function focusLandmark(target: HTMLElement) {
	const added = !target.hasAttribute("tabindex");
	if (added) target.setAttribute("tabindex", "-1");

	target.focus({ preventScroll: true });

	// Hidden elements can't take focus.
	if (document.activeElement !== target) {
		if (added) target.removeAttribute("tabindex");
		return false;
	}

	target.setAttribute(ROUTE_FOCUS_ATTRIBUTE, "");
	target.addEventListener(
		"blur",
		() => {
			target.removeAttribute(ROUTE_FOCUS_ATTRIBUTE);
			if (added) target.removeAttribute("tabindex");
		},
		{ once: true },
	);

	return true;
}

/** Focuses the page's heading, or `main` itself when it has none. */
export function focusPage(main: HTMLElement) {
	const heading = main.querySelector<HTMLElement>("h1");
	if (heading && focusLandmark(heading)) return;

	focusLandmark(main);
}

/**
 * Follows the page area through navigations and hands focus to each new
 * page once it has rendered. Call the returned function after every commit
 * with the deepest match's path and whether its page (rather than its
 * loading skeleton) is showing.
 */
export function createRouteFocus(getMain: () => HTMLElement | null) {
	/** The path of the page last shown; null until the first one lands. */
	let shownPath: string | null = null;
	/** A navigation under way, and the element focus was on when it began. */
	let navigation: { path: string; from: Element | null } | null = null;

	return function update(path: string, ready: boolean) {
		// The first page is the initial load or the shell's hydration: the
		// user hasn't gone anywhere yet.
		if (shownPath === null) {
			if (ready) shownPath = path;
			return;
		}

		// A search-only change, or a navigation that came back.
		if (path === shownPath) {
			navigation = null;
			return;
		}

		if (navigation?.path !== path) {
			navigation = { path, from: document.activeElement };
		}

		if (!ready) return;

		const { from } = navigation;
		navigation = null;
		shownPath = path;

		const main = getMain();
		if (!main) return;

		const current = document.activeElement;

		// The old page has unmounted, so focus inside main is the new page's
		// own choice. Focus elsewhere stays if the user moved it while the
		// page loaded, or if they may still be typing there.
		const keep =
			!isLost(current) &&
			((current !== main && main.contains(current)) ||
				current !== from ||
				isTextField(current));

		if (!keep) focusPage(main);
	};
}
