import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { ErrorState } from "./error-state";

/** Default route error boundary: the player and header stay mounted. */
export function RouteError({ error, reset }: ErrorComponentProps) {
	const router = useRouter();

	return (
		<div className="page py-16">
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
