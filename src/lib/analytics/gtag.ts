/**
 * Google Analytics 4 through gtag.js. The measurement ID is read at build
 * time from `VITE_GA_MEASUREMENT_ID` (set for production builds in
 * `.env.production`). Without a valid ID nothing loads, and development
 * builds log each event to the console instead.
 *
 * Page views are sent by the app on every navigation, not by gtag: the SPA
 * knows when a page and its title are ready, and the property's "page
 * changes based on browser history events" measurement is turned off.
 */

const MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/;

/** Shared parameters such as page_location may be longer than event values. */
const PAGE_PARAM_PREFIX = "page_";

/** GA4 truncates longer event parameter values. */
const MAX_VALUE_LENGTH = 100;

/**
 * Email addresses, plain or percent-encoded as in a URL's query. Google's
 * terms forbid sending personal information, and a search box invites it.
 */
const EMAIL_PATTERN = /[\w.+-]+(?:@|%40)[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi;

const REDACTED_EMAIL = "[email]";

export function parseMeasurementId(value: string | undefined) {
	const id = value?.trim() ?? "";

	return MEASUREMENT_ID_PATTERN.test(id) ? id : null;
}

export const GA_MEASUREMENT_ID = parseMeasurementId(
	import.meta.env.VITE_GA_MEASUREMENT_ID,
);

/**
 * Runs in <head> before gtag.js has loaded: queues the consent defaults and
 * config so the library applies them first. There are no ads on this site,
 * so every advertising signal stays off; analytics storage is allowed.
 * Debug mode is set on each event instead (see `withDebugMode`): gtag.js
 * applies a config-level debug_mode to no event at all.
 */
export function gtagInitScript(measurementId: string) {
	const config = {
		send_page_view: false,
		allow_google_signals: false,
		allow_ad_personalization_signals: false,
	};

	return `window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
gtag("consent", "default", {
	ad_storage: "denied",
	ad_user_data: "denied",
	ad_personalization: "denied",
	analytics_storage: "granted"
});
gtag("js", new Date());
gtag("config", ${JSON.stringify(measurementId)}, ${JSON.stringify(config)});`;
}

export function gtagScriptUrl(measurementId: string) {
	return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
}

export type EventParams = Record<
	string,
	string | number | boolean | null | undefined
>;

/**
 * Drops empty values, which GA would record as "(not set)" anyway, replaces
 * email addresses, and shortens long values to the length GA keeps.
 */
export function cleanParams(params: EventParams) {
	const clean: Record<string, string | number | boolean> = {};

	for (const [key, value] of Object.entries(params)) {
		if (value === null || value === undefined || value === "") continue;

		if (typeof value !== "string") {
			clean[key] = value;
			continue;
		}

		const redacted = value.replace(EMAIL_PATTERN, REDACTED_EMAIL);

		clean[key] = key.startsWith(PAGE_PARAM_PREFIX)
			? redacted
			: redacted.slice(0, MAX_VALUE_LENGTH);
	}

	return clean;
}

declare global {
	interface Window {
		gtag?: (...args: unknown[]) => void;
	}
}

/**
 * Marks an event as development traffic, for DebugView and the property's
 * developer-traffic filter. Only events that carry debug_mode themselves are
 * marked, so gtag's own (scrolls, engagement) are not. Any value, false
 * included, turns debug mode on, so it is only ever added.
 */
export function withDebugMode<T extends object>(params: T, debug: boolean) {
	return debug ? { ...params, debug_mode: true } : params;
}

/** Sends one event; a no-op on the server and when analytics is off. */
export function sendGtagEvent(name: string, params: EventParams) {
	if (typeof window === "undefined") return;

	const clean = cleanParams(params);

	if (import.meta.env.DEV) console.debug("[analytics]", name, clean);

	if (!GA_MEASUREMENT_ID) return;

	// The init script defines gtag before any app code runs; it queues events
	// until gtag.js loads, and harmlessly when a blocker stops it loading.
	window.gtag?.("event", name, withDebugMode(clean, import.meta.env.DEV));
}

/**
 * Sets the page every later event belongs to, gtag's own (scrolls, outbound
 * clicks, engagement) included. Without it they would carry the address
 * bar's raw URL, before redaction, and the document's title, which the
 * router updates only after a page renders.
 */
export function setGtagPage(params: EventParams) {
	if (typeof window === "undefined" || !GA_MEASUREMENT_ID) return;

	window.gtag?.("set", cleanParams(params));
}
