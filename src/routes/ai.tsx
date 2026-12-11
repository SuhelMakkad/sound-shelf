import { createFileRoute } from "@tanstack/react-router";
import { Bot, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { CopyButton } from "#/features/mcp/components/copy-button";
import {
	type ClientGuide,
	clientGuides,
	EXAMPLE_PROMPTS,
	mcpEndpoint,
	TOOL_GUIDE,
} from "#/features/mcp/connect";
import { trackEvent } from "#/lib/analytics";
import { pageHead, SITE_URL } from "#/lib/seo";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/ai")({
	head: () =>
		pageHead({
			title: "Use Sound Shelf with AI · MCP server for free audio",
			description:
				"Connect Claude, ChatGPT, Codex, Cursor, VS Code or any MCP client to Sound Shelf's free, read-only MCP server and search millions of openly licensed sounds.",
			path: "/ai",
		}),
	component: AiPage,
});

/** The page only renders in the browser (SPA), but guard for the shell. */
function siteOrigin() {
	return typeof window === "undefined" ? SITE_URL : window.location.origin;
}

function AiPage() {
	const endpoint = mcpEndpoint(siteOrigin());
	const guides = clientGuides(endpoint);

	return (
		<div className="ambient-glow">
			<div className="page flex flex-col gap-12 pt-12 sm:pt-16">
				<header className="max-w-3xl">
					<p className="mb-3 text-xs font-bold tracking-[0.2em] text-primary uppercase">
						For AI agents · Model Context Protocol
					</p>
					<h1 className="font-display text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl">
						Use Sound Shelf with AI
					</h1>
					<p className="mt-4 text-base text-pretty text-muted-foreground sm:text-lg">
						Connect Claude, ChatGPT, Cursor or any MCP client, then ask for the
						sound you need. Your assistant searches millions of openly licensed
						songs, effects and recordings, and brings back listen links, license
						terms and attribution.
					</p>
				</header>

				<EndpointCard endpoint={endpoint} />

				<section aria-labelledby="connect-heading">
					<h2
						id="connect-heading"
						className="mb-1 font-display text-2xl font-semibold tracking-tight"
					>
						Connect your assistant
					</h2>
					<p className="mb-5 text-sm text-muted-foreground">
						Pick your client and paste one line.
					</p>
					<ClientPicker guides={guides} />
				</section>

				<div className="grid gap-10 lg:grid-cols-2">
					<section aria-labelledby="prompts-heading">
						<h2
							id="prompts-heading"
							className="mb-4 font-display text-2xl font-semibold tracking-tight"
						>
							Try asking
						</h2>
						<ul className="flex flex-col gap-2">
							{EXAMPLE_PROMPTS.map((prompt, index) => (
								<li
									key={prompt}
									className="flex items-center gap-3 rounded-xl border bg-card py-2 pr-2 pl-4 text-sm"
								>
									<Sparkles className="size-4 shrink-0 text-primary" />
									<span className="flex-1">{prompt}</span>
									<CopyButton
										text={prompt}
										label="Copy this prompt"
										snippet={`prompt:${index + 1}`}
									/>
								</li>
							))}
						</ul>
					</section>

					<section aria-labelledby="tools-heading">
						<h2
							id="tools-heading"
							className="mb-4 font-display text-2xl font-semibold tracking-tight"
						>
							What your assistant can do
						</h2>
						<dl className="flex flex-col gap-4">
							{TOOL_GUIDE.map((tool) => (
								<div key={tool.name}>
									<dt className="font-mono text-sm font-semibold">
										{tool.name}
									</dt>
									<dd className="mt-0.5 text-sm text-muted-foreground">
										{tool.summary}
									</dd>
								</div>
							))}
						</dl>
						<p className="mt-6 text-sm text-pretty text-muted-foreground">
							Results come from titles and tags, so listen before you choose.
							Each track keeps its own license: credit the creator when it asks
							for it.
						</p>
					</section>
				</div>
			</div>
		</div>
	);
}

function EndpointCard({ endpoint }: { endpoint: string }) {
	return (
		<section
			aria-labelledby="endpoint-heading"
			className="rounded-2xl border bg-card p-5 sm:p-6"
		>
			<div className="flex items-center gap-2">
				<Bot className="size-5 text-primary" />
				<h2 id="endpoint-heading" className="font-semibold">
					MCP server URL
				</h2>
			</div>

			<div className="mt-3 flex items-center gap-2 rounded-xl bg-muted py-1.5 pr-1.5 pl-4">
				<code className="min-w-0 flex-1 truncate font-mono text-sm sm:text-base">
					{endpoint}
				</code>
				<CopyButton
					text={endpoint}
					label="Copy the MCP server URL"
					snippet="endpoint"
				/>
			</div>

			<ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
				<li className="flex items-center gap-2">
					<KeyRound className="size-4" /> No sign-up or API key
				</li>
				<li className="flex items-center gap-2">
					<ShieldCheck className="size-4" /> Read-only: it can only search
				</li>
			</ul>
		</section>
	);
}

const TAB_KEYS: Record<string, (index: number, count: number) => number> = {
	ArrowRight: (index, count) => (index + 1) % count,
	ArrowLeft: (index, count) => (index - 1 + count) % count,
	Home: () => 0,
	End: (_, count) => count - 1,
};

function ClientPicker({ guides }: { guides: ClientGuide[] }) {
	const [selected, setSelected] = useState(guides[0].id);
	const guide = guides.find((item) => item.id === selected) ?? guides[0];

	function select(id: string) {
		if (id === selected) return;

		setSelected(id);
		trackEvent("select_content", { content_type: "ai_client", content_id: id });
	}

	// Arrow keys move between tabs, as in any tab list.
	function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		const move = TAB_KEYS[event.key];
		if (!move) return;

		event.preventDefault();
		const index = guides.findIndex((item) => item.id === guide.id);
		const next = guides[move(index, guides.length)];

		select(next.id);
		document.getElementById(`client-tab-${next.id}`)?.focus();
	}

	return (
		<div className="rounded-2xl border bg-card">
			<div
				role="tablist"
				aria-label="AI clients"
				className="flex gap-1 overflow-x-auto border-b p-2"
				onKeyDown={onKeyDown}
			>
				{guides.map((item) => (
					<button
						key={item.id}
						type="button"
						role="tab"
						id={`client-tab-${item.id}`}
						aria-selected={item.id === guide.id}
						aria-controls="client-panel"
						tabIndex={item.id === guide.id ? 0 : -1}
						onClick={() => select(item.id)}
						className={cn(
							"h-8 shrink-0 rounded-full px-3 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none",
							item.id === guide.id && "bg-accent text-foreground",
						)}
					>
						{item.name}
					</button>
				))}
			</div>

			<div
				id="client-panel"
				role="tabpanel"
				aria-labelledby={`client-tab-${guide.id}`}
				className="p-5"
			>
				<p className="text-sm text-muted-foreground">{guide.how}</p>
				<div className="mt-3 flex items-start gap-2 rounded-xl bg-muted py-1.5 pr-1.5 pl-4">
					<pre className="min-w-0 flex-1 overflow-x-auto py-1.5 font-mono text-sm">
						<code>{guide.snippet}</code>
					</pre>
					<CopyButton
						text={guide.snippet}
						label={`Copy the ${guide.name} setup`}
						snippet={`setup:${guide.id}`}
					/>
				</div>
			</div>
		</div>
	);
}
