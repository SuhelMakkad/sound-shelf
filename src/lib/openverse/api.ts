import { openverseFetch } from "./client";
import { type AudioSearch, toApiParams } from "./search-params";
import type { Audio, AudioSourceStat, Paginated, Waveform } from "./types";

type Signal = AbortSignal | undefined;

export function searchAudio(
	search: AudioSearch,
	page: number,
	signal?: Signal,
) {
	return openverseFetch<Paginated<Audio>>("/audio/", {
		params: toApiParams(search, page),
		signal,
	});
}

export function getAudio(id: string, signal?: Signal) {
	return openverseFetch<Audio>(`/audio/${encodeURIComponent(id)}/`, {
		signal,
	});
}

export function getRelatedAudio(id: string, signal?: Signal) {
	return openverseFetch<Paginated<Audio>>(
		`/audio/${encodeURIComponent(id)}/related/`,
		{ signal },
	);
}

export function getWaveform(id: string, signal?: Signal) {
	return openverseFetch<Waveform>(
		`/audio/${encodeURIComponent(id)}/waveform/`,
		{
			signal,
		},
	);
}

export function getAudioSources(signal?: Signal) {
	return openverseFetch<AudioSourceStat[]>("/audio/stats/", { signal });
}
