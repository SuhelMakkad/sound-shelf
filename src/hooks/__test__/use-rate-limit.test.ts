import { describe, expect, it } from "vitest";
import { rateLimitAnnouncement } from "../use-rate-limit";

const NOW = 1_000_000;

describe("rateLimitAnnouncement", () => {
	it("announces once when a cooldown starts, with the seconds left", () => {
		expect(rateLimitAnnouncement(0, NOW + 60_000, NOW)).toBe(
			"Openverse is limiting requests from your network. New searches resume in about 60 seconds.",
		);
	});

	it("rounds a partial second up and keeps one second singular", () => {
		expect(rateLimitAnnouncement(0, NOW + 4_200, NOW)).toContain(
			"about 5 seconds.",
		);
		expect(rateLimitAnnouncement(0, NOW + 300, NOW)).toContain(
			"about 1 second.",
		);
	});

	it("announces once when the cooldown ends", () => {
		expect(rateLimitAnnouncement(NOW + 60_000, 0, NOW + 60_050)).toBe(
			"Searches are available again.",
		);
	});

	it("stays quiet while nothing starts or ends", () => {
		// The countdown ticking never changes the end time, and a second 429
		// during a cooldown only pushes it later.
		expect(rateLimitAnnouncement(0, 0, NOW)).toBeNull();
		expect(rateLimitAnnouncement(NOW + 60_000, NOW + 60_000, NOW)).toBeNull();
		expect(rateLimitAnnouncement(NOW + 60_000, NOW + 65_000, NOW)).toBeNull();
	});

	it("speaks only at the edges across a whole cooldown", () => {
		// The end times the hook sees across one cooldown, one per render.
		const until = NOW + 3_000;
		const seen = [0, until, until, until, until, 0, 0];
		const spoken: string[] = [];

		for (let i = 1; i < seen.length; i++) {
			const message = rateLimitAnnouncement(seen[i - 1], seen[i], NOW + i);
			if (message) spoken.push(message);
		}

		expect(spoken).toEqual([
			"Openverse is limiting requests from your network. New searches resume in about 3 seconds.",
			"Searches are available again.",
		]);
	});
});
