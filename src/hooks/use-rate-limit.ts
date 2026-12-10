import { useEffect, useState, useSyncExternalStore } from "react";
import { getRateLimitCooldownUntil, subscribeRateLimit } from "#/lib/openverse";

/** Seconds left in the Openverse rate-limit cooldown, ticking down live. */
export function useRateLimitRemaining() {
	const until = useSyncExternalStore(
		subscribeRateLimit,
		getRateLimitCooldownUntil,
		() => 0,
	);
	const [now, setNow] = useState(() => Date.now());

	useEffect(() => {
		if (!until) return;

		setNow(Date.now());
		const timer = setInterval(() => setNow(Date.now()), 1000);

		return () => clearInterval(timer);
	}, [until]);

	return until > now ? Math.ceil((until - now) / 1000) : 0;
}
