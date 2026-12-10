import { afterEach, describe, expect, it, vi } from "vitest";

/** Lets every queued promise callback run, but no timers. */
async function flushMicrotasks() {
	for (let i = 0; i < 10; i++) await Promise.resolve();
}

async function loadPolicy(features: () => Promise<unknown>) {
	vi.resetModules();
	vi.doMock("#/lib/motion-features", features);

	return import("#/lib/motion-policy");
}

describe("loadMotionFeatures", () => {
	afterEach(() => {
		vi.doUnmock("#/lib/motion-features");
		vi.useRealTimers();
	});

	it("reports ready only after LazyMotion has taken the features", async () => {
		vi.useFakeTimers();
		const bundle = { renderer: () => null };
		const policy = await loadPolicy(async () => ({ default: bundle }));
		expect(policy.isMotionReady()).toBe(false);

		// LazyMotion attaches its own handler after calling the loader and
		// registers the features in it; nothing may count as ready before that.
		let readyWhenLazyMotionLoaded: boolean | undefined;
		const loaded = await policy.loadMotionFeatures().then((features) => {
			readyWhenLazyMotionLoaded = policy.isMotionReady();
			return features;
		});
		await flushMicrotasks();

		expect(loaded).toBe(bundle);
		expect(readyWhenLazyMotionLoaded).toBe(false);
		expect(policy.isMotionReady()).toBe(false);

		vi.runAllTimers();
		expect(policy.isMotionReady()).toBe(true);
	});

	it("stays not ready when the download fails, so effects keep rendering in place", async () => {
		vi.useFakeTimers();
		const policy = await loadPolicy(async () => {
			throw new Error("chunk failed");
		});

		await expect(policy.loadMotionFeatures()).rejects.toThrow();
		await flushMicrotasks();
		vi.runAllTimers();

		expect(policy.isMotionReady()).toBe(false);
	});
});
