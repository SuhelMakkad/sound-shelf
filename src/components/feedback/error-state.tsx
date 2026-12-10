import { CloudOff, Hourglass, RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "#/components/ui/button";
import { useRateLimitRemaining } from "#/hooks/use-rate-limit";
import { isOpenverseError } from "#/lib/openverse";
import { EmptyState } from "./empty-state";

interface ErrorStateProps {
	error: unknown;
	onRetry?: () => void;
	title?: string;
	className?: string;
}

/** Explains an API failure in plain language, with a retry when it can help. */
export function ErrorState({
	error,
	onRetry,
	title,
	className,
}: ErrorStateProps) {
	const remaining = useRateLimitRemaining();

	if (isOpenverseError(error) && error.isRateLimited) {
		return (
			<EmptyState
				className={className}
				icon={Hourglass}
				title="Taking a short breather"
				description={
					remaining > 0
						? `Openverse limits how often anonymous visitors can search. You can try again in ${remaining}s; anything you've already opened still plays.`
						: "Openverse limits how often anonymous visitors can search. You can try again now."
				}
				action={
					onRetry && (
						<Button
							variant="outline"
							onClick={onRetry}
							disabled={remaining > 0}
						>
							<RotateCw /> Try again
						</Button>
					)
				}
			/>
		);
	}

	const offline = isOpenverseError(error) && error.isNetworkError;

	return (
		<EmptyState
			className={className}
			icon={offline ? CloudOff : TriangleAlert}
			title={
				title ?? (offline ? "You seem to be offline" : "Something went wrong")
			}
			description={
				offline
					? "We couldn't reach Openverse. Check your connection and try again."
					: error instanceof Error
						? error.message
						: "An unexpected error occurred."
			}
			action={
				onRetry && (
					<Button variant="outline" onClick={onRetry}>
						<RotateCw /> Try again
					</Button>
				)
			}
		/>
	);
}
