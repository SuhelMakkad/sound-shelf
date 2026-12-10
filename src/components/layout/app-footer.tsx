import { ShellLink } from "./app-header";

export function AppFooter() {
	return (
		<footer className="page border-t pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))] text-sm text-muted-foreground">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<p>
					Audio from{" "}
					<a
						href="https://openverse.org"
						target="_blank"
						rel="noreferrer"
						className="font-semibold text-foreground underline-offset-2 hover:underline"
					>
						Openverse
					</a>
					. Each track keeps its own license: check it before you reuse.{" "}
					<ShellLink
						to="/ai"
						activeProps={{}}
						className="font-semibold text-foreground underline-offset-2 hover:underline"
					>
						Use it with AI
					</ShellLink>
				</p>
				<p className="hidden items-center gap-3 md:flex">
					<span>
						<kbd className="font-sans font-semibold">Space</kbd> play/pause
					</span>
					<span>
						<kbd className="font-sans font-semibold">← →</kbd> seek
					</span>
					<span>
						<kbd className="font-sans font-semibold">⇧ ← →</kbd> prev/next
					</span>
					<span>
						<kbd className="font-sans font-semibold">/</kbd> search
					</span>
				</p>
			</div>
		</footer>
	);
}
