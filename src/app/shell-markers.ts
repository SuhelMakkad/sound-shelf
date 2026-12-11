/**
 * The prerendered shell is the same file for every URL and every visitor,
 * so it carries every page's skeleton and lets CSS pick. This inline script
 * runs before first paint and tags <html> for that CSS (see styles.css):
 *
 * - `data-shell-route`: the page the static host served the shell for.
 *   Keep the patterns in step with the routes; like the router, they ignore
 *   case.
 * - `data-has-history`: this device has listening history, so the Discover
 *   skeleton includes the "Jump back in" shelf the page will show.
 *
 * It also removes the shell's site-wide description and social card
 * (`SHELL_SEO_ATTRIBUTE`). Crawlers without JavaScript have read them; the
 * page sets its own once it loads, and React never claims the shell's.
 */
import { LIBRARY_STORAGE_KEY, libraryStore } from "#/features/library/store";
import { SHELL_SEO_ATTRIBUTE } from "#/lib/seo/site";

export const HISTORY_ATTRIBUTE = "data-has-history";

// A substring test instead of parsing a library of up to 500 tracks before
// first paint. JSON.stringify writes this key without spaces, and the same
// text inside a string value would have its quotes escaped.
const HISTORY_MARKER = '"history":[{';

export const SHELL_SCRIPT = `(function () {
	var root = document.documentElement;
	var path = location.pathname;

	var route =
		path === "/" ? "discover" :
		/^\\/search\\/?$/i.test(path) ? "search" :
		/^\\/audio\\/[^/]+\\/?$/i.test(path) ? "track" :
		/^\\/library\\/?$/i.test(path) ? "library" :
		"none";

	root.setAttribute("data-shell-route", route);

	var shellSeo = document.querySelectorAll("[${SHELL_SEO_ATTRIBUTE}]");
	for (var i = 0; i < shellSeo.length; i++) shellSeo[i].remove();

	try {
		var library = localStorage.getItem(${JSON.stringify(LIBRARY_STORAGE_KEY)}) || "";

		if (library.indexOf(${JSON.stringify(HISTORY_MARKER)}) > -1) {
			root.setAttribute(${JSON.stringify(HISTORY_ATTRIBUTE)}, "");
		}
	} catch (error) {
		// Storage disabled: no history to show.
	}
})();`;

/**
 * Keeps `data-has-history` in step with the library once it has loaded, so
 * the Discover skeleton keeps matching the page later in the session.
 */
export function syncHistoryMarker() {
	function mark() {
		const { hydrated, history } = libraryStore.get();

		// Until storage is read, the script's answer is the best one.
		if (!hydrated) return;

		document.documentElement.toggleAttribute(
			HISTORY_ATTRIBUTE,
			history.length > 0,
		);
	}

	const subscription = libraryStore.subscribe(mark);
	mark();

	return () => subscription.unsubscribe();
}
