/**
 * The events Sound Shelf sends, one entry per name, so every call site uses
 * the same parameters. Names follow GA4's recommended events where one fits
 * (page_view, search, select_content, exception); the rest describe the
 * listening journey. Custom parameters are registered as custom dimensions
 * in the GA property, so add new ones there too.
 */
import type { Audio, AudioSearch } from "#/lib/openverse";
import { displaySource, displayTitle } from "#/lib/openverse";
import { type EventParams, sendGtagEvent } from "./gtag";

/** What the events say about a track. */
export interface TrackParams {
	track_id: string;
	track_title: string;
	track_source: string;
	track_license: string;
	track_duration_sec?: number;
}

interface SearchResultParams {
	/** Active filters as `key:value` pairs, e.g. "length:short;source:freesound". */
	search_filters: string;
	filter_count: number;
	/** How many tracks Openverse matched in all. */
	result_count: number;
}

export interface AnalyticsEvents {
	page_view: {
		page_title: string;
		page_location: string;
		/** The previous page in the app; the first page keeps the document's. */
		page_referrer?: string;
		/** discover, search, track, library, ai, not_found or error. */
		page_type: string;
	};
	search: SearchResultParams & { search_term: string };
	browse_category: SearchResultParams;
	select_content:
		| { content_type: "track"; content_id: string; list_name: string }
		| { content_type: "ai_client"; content_id: string };
	audio_start: TrackParams & {
		list_name: string;
		/** select, next, previous, jump, auto, retry or replay. */
		start_reason: string;
		/** From 1. */
		queue_position: number;
		queue_length: number;
	};
	audio_progress: TrackParams & { percent: number };
	audio_complete: TrackParams;
	audio_error: TrackParams & { error_message: string };
	like_track: TrackParams;
	unlike_track: TrackParams;
	copy_attribution: TrackParams;
	/** The "Download at <source>" link on a track page. */
	download_click: TrackParams & { link_domain: string };
	/** A setup snippet, endpoint or example prompt on the /ai page. */
	copy_ai_snippet: { snippet: string };
	rate_limited: { cooldown_seconds: number };
	exception: { description: string; fatal: boolean };
}

export type AnalyticsEventName = keyof AnalyticsEvents;

export function trackEvent<Name extends AnalyticsEventName>(
	name: Name,
	params: AnalyticsEvents[Name],
) {
	sendGtagEvent(name, params as unknown as EventParams);
}

export function trackParams(track: Audio): TrackParams {
	const license = [track.license, track.license_version]
		.filter(Boolean)
		.join(" ");

	return {
		track_id: track.id,
		track_title: displayTitle(track),
		track_source: displaySource(track.source),
		track_license: license,
		track_duration_sec: track.duration
			? Math.round(track.duration / 1000)
			: undefined,
	};
}

/**
 * The kind of list a queue or link came from, without the specifics: a
 * player context such as "Search · rain" or "Related · Thunder" becomes
 * "Search" or "Related", which groups well in reports.
 */
export function listName(context: string | null | undefined) {
	return context?.split(" · ")[0]?.trim() || "Single track";
}

/**
 * Active filters in a stable order, e.g. "length:short;source:freesound".
 * Semicolons separate them because license_type is itself a comma list.
 */
export function describeFilters(search: AudioSearch) {
	const { q: _query, ...filters } = search;

	return Object.entries(filters)
		.filter(([, value]) => value)
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}:${value}`)
		.join(";");
}
