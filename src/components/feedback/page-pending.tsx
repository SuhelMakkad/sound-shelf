import { Loader2 } from "lucide-react";

/**
 * Fallback for the prerendered shell, which is shared by every route and so
 * cannot know which page skeleton to draw. It stays blank briefly so fast
 * loads go straight to the page; slow ones get a spinner.
 */
export function PagePending() {
	return (
		<output className="page flex min-h-[40vh] items-center justify-center">
			<Loader2 className="delayed-reveal size-6 animate-spin text-muted-foreground" />
			<span className="sr-only">Loading…</span>
		</output>
	);
}
