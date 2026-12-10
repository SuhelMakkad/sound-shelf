import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	plugins: [
		devtools(),
		// Runs the server (the MCP endpoint) in workerd in dev, and builds the
		// Worker for `wrangler deploy`.
		cloudflare({ viteEnvironment: { name: "ssr" } }),
		tailwindcss(),
		tanstackStart({
			router: { generatedRouteTree: "route-tree.gen.ts" },
			spa: {
				enabled: true,
				// Static hosts (Cloudflare's SPA fallback included) serve index.html
				// for unknown paths, so write the shell there.
				prerender: { outputPath: "/index" },
			},
		}),
		viteReact(),
	],
});
