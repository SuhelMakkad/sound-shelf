import { describe, expect, it } from "vitest";
import { moveByKey } from "../track-waveform";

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
