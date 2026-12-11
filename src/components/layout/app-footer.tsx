import { ShellLink } from "./app-header";

const LINK_CLASS =
	"font-semibold text-foreground underline-offset-2 hover:underline";

/**
 * The footer is in the prerendered shell, so its text is the one plain
 * description of the site that every URL serves before JavaScript runs:
 * keep it accurate, short and free of location-dependent markup.
 */
export function AppFooter() {
	return (
		<footer className="page border-t pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))] text-sm text-muted-foreground">
			<div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
				<p className="max-w-2xl text-pretty leading-relaxed">
					Sound Shelf brings together free, openly licensed audio from{" "}
					<a
						href="https://openverse.org"
						target="_blank"
						rel="noreferrer"
						className={LINK_CLASS}
					>
						Openverse
					</a>
					, including songs from Jamendo, sounds from Freesound and recordings
					from Wikimedia Commons. Check each track’s license before reuse.{" "}
					<ShellLink to="/ai" activeProps={{}} className={LINK_CLASS}>
						Use it with AI
					</ShellLink>
				</p>
				<ul
					aria-label="Keyboard shortcuts"
					className="hidden shrink-0 grid-cols-2 gap-x-8 gap-y-2 text-xs md:grid"
				>
					{[
						["Space", "Play or pause"],
						["/", "Search"],
						["← →", "Seek"],
						["⇧ ← →", "Skip track"],
					].map(([key, label]) => (
						<li key={key} className="flex items-center gap-2">
							<kbd className="inline-flex min-w-12 items-center justify-center rounded-md border bg-card px-1.5 py-1 font-sans font-semibold text-foreground">
								{key}
							</kbd>
							{label}
						</li>
					))}
				</ul>
			</div>
		</footer>
	);
}
