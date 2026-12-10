import { Loader2 } from "lucide-react";

/**
 * Fallback for pages without a skeleton of their own. It stays blank briefly
 * so fast loads go straight to the page; slow ones get a spinner.
 */
export function PagePending() {
	return (
		<output className="page flex min-h-[40vh] items-center justify-center">
			{/* The reveal sits on a wrapper: animate-spin replaces any other
			    animation on the icon itself. */}
			<span className="delayed-reveal">
				<Loader2 className="size-6 animate-spin text-muted-foreground" />
			</span>
			<span className="sr-only">Loading…</span>
		</output>
	);
}
