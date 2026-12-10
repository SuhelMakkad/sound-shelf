import { Skeleton } from "#/components/ui/skeleton";
import { cn } from "#/lib/utils";

/**
 * Stands in for one line of text. Give it the line box of the text it
 * replaces (`h-6` for `text-base`, `h-5` for `text-sm`, …) plus a width, so
 * the real text lands without moving anything around it.
 */
export function SkeletonText({ className }: { className?: string }) {
	return (
		<span aria-hidden="true" className={cn("flex h-5 items-center", className)}>
			<Skeleton className="h-[60%] w-full rounded-full" />
		</span>
	);
}
