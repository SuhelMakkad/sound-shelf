import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "#/lib/utils";

interface EmptyStateProps {
	icon: LucideIcon;
	title: string;
	description?: ReactNode;
	action?: ReactNode;
	className?: string;
}

export function EmptyState({
	icon: Icon,
	title,
	description,
	action,
	className,
}: EmptyStateProps) {
	return (
		<div
			className={cn(
				"flex flex-col items-center justify-center gap-3 rounded-2xl border bg-card/55 px-6 py-14 text-center",
				className,
			)}
		>
			<div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
				<Icon className="size-6" />
			</div>

			<div className="max-w-sm space-y-1">
				<h3 className="font-display text-xl font-semibold tracking-tight">
					{title}
				</h3>
				{description && (
					<p className="text-sm text-muted-foreground">{description}</p>
				)}
			</div>

			{action}
		</div>
	);
}
