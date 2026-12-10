import type { Audio, Paginated } from "#/lib/openverse";
import { makeTrack } from "#/test/fixtures";
import type { Catalog, SearchParams } from "../catalog";

let counter = 0;

/** A track with a real UUID, so it passes the catalog's id check. */
export function makeAudio(overrides: Partial<Audio> = {}) {
	counter++;
	const id =
		overrides.id ??
		`00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;

	return makeTrack({
		title: `Track ${counter}`,
		url: `https://cdn.example.org/${id}.mp3`,
		...overrides,
		id,
	});
}

export function page(
	results: Audio[],
	{ page = 1, pageCount = 1, total = results.length } = {},
): Paginated<Audio> {
	return {
		result_count: total,
		page_count: pageCount,
		page_size: 20,
		page,
		results,
	};
}

/**
 * Answers searches from a function of the params and records every call,
 * so tests can assert on the upstream budget.
 */
export function fakeCatalog(
	respond: (params: SearchParams) => Paginated<Audio>,
	records: Audio[] = [],
) {
	const searches: SearchParams[] = [];
	const byId = new Map(records.map((audio) => [audio.id, audio]));

	const catalog: Catalog = {
		async search(params) {
			searches.push(params);
			const result = respond(params);
			for (const audio of result.results) byId.set(audio.id, audio);

			return result;
		},
		async detail(id) {
			const audio = byId.get(id);
			if (!audio) throw new Error(`unknown ${id}`);

			return audio;
		},
		async related() {
			return records;
		},
	};

	return { catalog, searches };
}
