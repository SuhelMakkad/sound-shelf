import { describe, expect, it } from "vitest";
import { moveByKey, waveformAria } from "../track-waveform";

describe("moveByKey", () => {
	it("steps with the arrows and clamps to the ends", () => {
		expect(moveByKey("ArrowRight", 0.5, 0.05)).toBeCloseTo(0.55);
		expect(moveByKey("ArrowDown", 0.5, 0.05)).toBeCloseTo(0.45);
		expect(moveByKey("ArrowLeft", 0.02, 0.05)).toBe(0);
		expect(moveByKey("ArrowUp", 0.98, 0.05)).toBe(1);
	});

	it("jumps with Page and Home/End keys", () => {
		expect(moveByKey("PageUp", 0.5, 0.05)).toBeCloseTo(0.6);
		expect(moveByKey("PageDown", 0.5, 0.05)).toBeCloseTo(0.4);
		expect(moveByKey("Home", 0.5, 0.05)).toBe(0);
		expect(moveByKey("End", 0.5, 0.05)).toBe(1);
	});

	it("ignores other keys", () => {
		expect(moveByKey("Enter", 0.5, 0.05)).toBeNull();
		expect(moveByKey("a", 0.5, 0.05)).toBeNull();
	});
});

describe("waveformAria", () => {
	it("counts in seconds once the length is known", () => {
		expect(waveformAria(65, 200, null)).toEqual({
			max: 200,
			now: 65,
			text: "1:05 of 3:20",
		});
	});

	it("counts in percent while the length is unknown", () => {
		// A seek can set a time before metadata says how long the track is.
		expect(waveformAria(10, 0, null)).toEqual({
			max: 100,
			now: 0,
			text: "0:10, length not known yet",
		});
		expect(waveformAria(0, 0, 0.25)).toEqual({
			max: 100,
			now: 25,
			text: "25% of the track",
		});
	});
});
