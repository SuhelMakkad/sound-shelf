import { type ComponentProps, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Artwork } from "../artwork";

const track = { id: "track-1", thumbnail: "https://example.org/cover.jpg" };

function artwork(item: ComponentProps<typeof Artwork>["track"]) {
	return renderToStaticMarkup(createElement(Artwork, { track: item }));
}

describe("track artwork", () => {
	it("keeps the original cover for unflagged tracks", () => {
		expect(artwork(track)).toContain(track.thumbnail);
	});

	it("uses the same local cover for a missing or sensitive thumbnail", () => {
		const local = artwork({ ...track, thumbnail: null });
		expect(local).toContain("background-position");
		for (const flags of [
			{ mature: true },
			{ unstable__sensitivity: ["sensitive"] },
		]) {
			const cover = artwork({ ...track, ...flags });
			expect(cover).not.toContain(track.thumbnail);
			expect(cover).toBe(local);
		}
	});
});
