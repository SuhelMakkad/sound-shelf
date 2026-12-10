import { Hourglass } from "lucide-react";
import { useRateLimitRemaining } from "#/hooks/use-rate-limit";

export function RateLimitBanner() {
	const remaining = useRateLimitRemaining();
	if (remaining <= 0) return null;

	return (
		<output className="block border-b bg-primary/10 text-sm">
			<p className="page flex items-center gap-2 py-2">
				<Hourglass className="size-4 shrink-0 text-primary" />
				<span>
					Openverse is limiting requests from your network. New searches resume
					in <strong className="tabular-nums">{remaining}s</strong>; everything
					already loaded still plays.
				</span>
			</p>
		</output>
	);
}
