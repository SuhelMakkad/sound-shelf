import {
	AudioWaveform,
	Bird,
	CloudRain,
	Disc3,
	Guitar,
	Languages,
	type LucideIcon,
	Mic,
	Moon,
	Trees,
} from "lucide-react";
import type { AudioSearch } from "#/lib/openverse";

/** One-tap searches under the hero search box. They cost nothing until tapped. */
export const QUICK_SEARCHES = [
	"Rain",
	"Lo-fi",
	"Piano",
	"Ocean waves",
	"Birdsong",
	"Ambient",
	"Synthwave",
	"Footsteps",
	"Thunder",
	"Acoustic guitar",
];

export interface Topic {
	title: string;
	description: string;
	icon: LucideIcon;
	image: string;
	search: AudioSearch;
}

/**
 * Curated entry points. Effects come from Freesound by source because its
 * items have no category; Openverse's `sound_effect` category is empty.
 */
export const TOPICS: Topic[] = [
	{
		title: "Nature",
		description: "Forests, birds, rivers and wind",
		icon: Trees,
		image: "nature",
		search: { q: "nature", source: "freesound" },
	},
	{
		title: "Music",
		description: "Thousands of artists on Jamendo",
		icon: Disc3,
		image: "music",
		search: { category: "music", source: "jamendo" },
	},
	{
		title: "Rain & storms",
		description: "Downpours, drizzle and distant thunder",
		icon: CloudRain,
		image: "rain",
		search: { q: "rain", source: "freesound" },
	},
	{
		title: "Ambient",
		description: "Long, calm pieces to drift away to",
		icon: Moon,
		image: "ambient",
		search: { q: "ambient", length: "long" },
	},
	{
		title: "Sound effects",
		description: "Short hits, foley and UI sounds",
		icon: AudioWaveform,
		image: "effects",
		search: { q: "effect", source: "freesound", length: "shortest" },
	},
	{
		title: "Voices",
		description: "Speeches, readings and archives",
		icon: Mic,
		image: "voice",
		search: { q: "speech", source: "wikimedia_audio" },
	},
	{
		title: "Guitar",
		description: "Acoustic, electric and everything between",
		icon: Guitar,
		image: "guitar",
		search: { q: "guitar", category: "music" },
	},
	{
		title: "Birdsong",
		description: "Dawn choruses and field recordings",
		icon: Bird,
		image: "birds",
		search: { q: "birdsong" },
	},
	{
		title: "Pronunciations",
		description: "Hear how words are spoken",
		icon: Languages,
		image: "speech",
		search: { category: "pronunciation" },
	},
];

export interface FeaturedShelf {
	title: string;
	description: string;
	search: AudioSearch;
}

const FEATURED_SHELVES: FeaturedShelf[] = [
	{
		title: "Calm piano",
		description: "Gentle keys for focus and rest",
		search: { q: "piano calm" },
	},
	{
		title: "Lo-fi & chill",
		description: "Laid-back beats from independent artists",
		search: { q: "lofi", source: "jamendo" },
	},
	{
		title: "Rainy day",
		description: "Rain recordings from around the world",
		search: { q: "rain", source: "freesound" },
	},
	{
		title: "Cinematic",
		description: "Big, sweeping and atmospheric",
		search: { q: "cinematic", category: "music" },
	},
	{
		title: "Field recordings",
		description: "Real places, captured as they sound",
		search: { q: "field recording" },
	},
	{
		title: "Acoustic",
		description: "Unplugged songs and instrumentals",
		search: { q: "acoustic", category: "music" },
	},
	{
		title: "Synth & electronic",
		description: "Analog warmth and digital shimmer",
		search: { q: "synth", category: "music" },
	},
];

/** Built from local history, so its skeleton can show the real heading. */
export const RECENTLY_PLAYED_SHELF = {
	title: "Jump back in",
	description: "Recently played on this device",
};

/**
 * One featured shelf per day: the home page stays fresh while costing a
 * single (cached and persisted) request.
 */
export function featuredShelfFor(date = new Date()) {
	const dayNumber = Math.floor(date.getTime() / 86_400_000);

	return FEATURED_SHELVES[dayNumber % FEATURED_SHELVES.length];
}
