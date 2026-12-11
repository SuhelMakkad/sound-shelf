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
			<div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-10">
				<p className="max-w-3xl text-pretty">
					Sound Shelf is a free way to find and play openly licensed audio from{" "}
					<a
						href="https://openverse.org"
						target="_blank"
						rel="noreferrer"
						className={LINK_CLASS}
					>
						Openverse
					</a>
					: songs from Jamendo, sound effects and field recordings from
					Freesound, and speech and archives from Wikimedia Commons. Each track
					keeps its own Creative Commons or public-domain license: check it
					before you reuse. No sign-up needed.{" "}
					<ShellLink to="/ai" activeProps={{}} className={LINK_CLASS}>
						Use it with AI
					</ShellLink>
				</p>
				<p className="hidden shrink-0 items-center gap-3 md:flex">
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
