import { Link } from "@tanstack/react-router";
import { TrendingUp } from "lucide-react";
import { cn } from "#/lib/utils";
import { QUICK_SEARCHES } from "../content";

export function QuickSearches({
	className,
	compact = false,
}: {
	className?: string;
	compact?: boolean;
}) {
	return (
		<ul
			className={cn(
				"flex flex-wrap items-center gap-2",
				compact && "hero-searches",
				className,
			)}
			aria-label="Popular searches"
		>
			{compact && (
				<li aria-hidden="true" className="mr-1">
					<TrendingUp className="size-4.5 text-primary" />
				</li>
			)}
			{(compact ? QUICK_SEARCHES.slice(0, 5) : QUICK_SEARCHES).map((term) => (
				<li key={term}>
					<Link
						to="/search"
						search={{ q: term.toLowerCase() }}
						className={cn(
							"inline-flex items-center rounded-full border font-medium transition-[color,background-color,border-color,scale] duration-150 ease-out focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none motion-safe:active:scale-[0.97]",
							compact
								? "h-8 border-white/15 bg-white/[0.065] px-2.5 text-[13px] sm:px-3 xl:px-3.5 text-white/90 backdrop-blur-sm hover:border-white/40 hover:bg-white/15"
								: "h-9 bg-card px-4 text-sm text-muted-foreground hover:border-primary/40 hover:bg-primary/10 hover:text-foreground",
						)}
					>
						{term}
					</Link>
				</li>
			))}
		</ul>
	);
}
