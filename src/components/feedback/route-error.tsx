import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { ErrorState } from "./error-state";

/** Default route error boundary: the player and header stay mounted. */
export function RouteError({ error }: ErrorComponentProps) {
	const router = useRouter();

	return (
		<div className="page py-16">
			{/* React hoists this into <head>: an error, such as Openverse
			    rate-limiting a crawler, must not be indexed as the page. */}
			<meta name="robots" content="noindex" />
			<ErrorState
				error={error}
				// The new match resets the boundary. Resetting it immediately
				// renders the failed match again while the retry is in flight.
				onRetry={() => void router.invalidate()}
			/>
		</div>
	);
}
