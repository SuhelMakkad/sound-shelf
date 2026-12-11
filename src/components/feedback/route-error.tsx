import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { trackEvent } from "#/lib/analytics";
import { ErrorState } from "./error-state";

/** Default route error boundary: the player and header stay mounted. */
export function RouteError({ error, reset }: ErrorComponentProps) {
	const router = useRouter();

	useEffect(() => {
		trackEvent("exception", {
			description: error instanceof Error ? error.message : String(error),
			fatal: false,
		});
	}, [error]);

	return (
		<div className="page py-16">
			{/* React hoists this into <head>: an error, such as Openverse
			    rate-limiting a crawler, must not be indexed as the page. */}
			<meta name="robots" content="noindex" />
			<ErrorState
				error={error}
				onRetry={() => {
					reset();
					router.invalidate();
				}}
			/>
		</div>
	);
}
