import { readFile } from "node:fs/promises";
import path from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { findShellProblem } from "./src/app/shell-check.ts";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	environments: {
		ssr: {
			// The Worker only ever renders the SPA shell: in production, static
			// assets serve every path but /mcp and /llms.txt. TanStack Start sets
			// this for `vite dev`; at build time it instead asks for the shell with
			// a header that it honours only when Node's TSS_PRERENDERING is set,
			// and the prerender runs in workerd, which never sees that variable.
			define: {
				"process.env.TSS_SHELL": JSON.stringify("true"),
				"import.meta.env.TSS_SHELL": JSON.stringify("true"),
			},
		},
	},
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
		verifySpaShell(),
	],
});

/**
 * Fails the build when the prerendered shell is a rendered page rather than
 * every page's skeleton, since deep links would then fail to hydrate. Runs
 * after TanStack Start's prerender, which is also a late `buildApp` hook.
 */
function verifySpaShell(): Plugin {
	return {
		name: "sound-shelf:verify-spa-shell",
		apply: "build",
		enforce: "post",
		buildApp: {
			order: "post",
			async handler(builder) {
				const { root, build } = builder.environments.client.config;
				const shell = path.resolve(root, build.outDir, "index.html");

				const problem = findShellProblem(await readFile(shell, "utf8"));
				if (problem) throw new Error(`${shell}: ${problem}`);
			},
		},
	};
}
