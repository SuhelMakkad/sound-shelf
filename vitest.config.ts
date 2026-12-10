import { defineConfig } from "vitest/config";

// Unit tests cover framework-free modules, so they skip the Start/React plugins.
export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		environment: "jsdom",
		include: ["src/**/__test__/**/*.test.ts"],
		restoreMocks: true,
	},
});
