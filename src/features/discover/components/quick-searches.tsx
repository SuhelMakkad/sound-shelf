import { Link } from "@tanstack/react-router";
import { cn } from "#/lib/utils";
import { QUICK_SEARCHES } from "../content";

export function QuickSearches({ className }: { className?: string }) {
	return (
		<ul
			className={cn("flex flex-wrap gap-2", className)}
			aria-label="Popular searches"
		>
			{QUICK_SEARCHES.map((term) => (
				<li key={term}>
					<Link
						to="/search"
						search={{ q: term.toLowerCase() }}
						className="inline-flex h-9 items-center rounded-full border bg-card/60 px-4 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
					>
						{term}
					</Link>
				</li>
			))}
		</ul>
	);
}
