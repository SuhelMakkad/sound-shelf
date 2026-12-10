/**
 * Types for the subset of the Openverse v1 audio API this app uses.
 * Reference: https://api.openverse.org/v1/
 */

export interface AudioTag {
	name: string;
	accuracy: number | null;
}

export interface AudioAltFile {
	url: string;
	bit_rate: number | null;
	filesize: number | null;
	filetype: string | null;
	sample_rate: number | null;
}

export interface AudioSet {
	title: string | null;
	foreign_landing_url: string | null;
	creator: string | null;
	creator_url: string | null;
	url: string | null;
	filesize: number | null;
	filetype: string | null;
}

export interface Audio {
	id: string;
	title: string | null;
	indexed_on: string;
	foreign_landing_url: string | null;
	url: string | null;
	creator: string | null;
	creator_url: string | null;
	license: string;
	license_version: string | null;
	license_url: string | null;
	provider: string | null;
	source: string | null;
	category: string | null;
	genres: string[] | null;
	filesize: number | null;
	filetype: string | null;
	tags: AudioTag[] | null;
	alt_files: AudioAltFile[] | null;
	attribution: string | null;
	fields_matched: string[] | null;
	mature: boolean;
	audio_set: AudioSet | null;
	/** Duration in milliseconds. */
	duration: number | null;
	bit_rate: number | null;
	sample_rate: number | null;
	thumbnail: string | null;
	detail_url: string;
	related_url: string;
	waveform: string;
	unstable__sensitivity?: string[];
}

export interface Paginated<T> {
	result_count: number;
	page_count: number;
	page_size: number;
	page: number;
	results: T[];
}

export interface Waveform {
	len: number;
	/** Normalised amplitudes in the range 0..1. */
	points: number[];
}

export interface AudioSourceStat {
	source_name: string;
	display_name: string;
	source_url: string;
	logo_url: string | null;
	media_count: number;
}
