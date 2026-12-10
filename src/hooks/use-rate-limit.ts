import { useEffect, useState, useSyncExternalStore } from "react";
import { getRateLimitCooldownUntil, subscribeRateLimit } from "#/lib/openverse";

/** How long an announcement stays in the live region before it is cleared. */
export const ANNOUNCEMENT_MS = 7000;

/** Epoch ms when the current cooldown ends; 0 when there is none. */
function useCooldownUntil() {
	return useSyncExternalStore(
		subscribeRateLimit,
		getRateLimitCooldownUntil,
		() => 0,
	);
}

/** Seconds left in the Openverse rate-limit cooldown, ticking down live. */
export function useRateLimitRemaining() {
	const until = useCooldownUntil();
	const [now, setNow] = useState(() => Date.now());

	useEffect(() => {
		if (!until) return;

		setNow(Date.now());
		const timer = setInterval(() => setNow(Date.now()), 1000);

		return () => clearInterval(timer);
	}, [until]);

	return until > now ? Math.ceil((until - now) / 1000) : 0;
}

/**
 * What to tell screen readers when the cooldown end time changes from
 * `previousUntil` to `until`: a message when a cooldown starts or ends, and
 * `null` otherwise, including when a running cooldown is only extended.
 */
export function rateLimitAnnouncement(
	previousUntil: number,
	until: number,
	now: number,
) {
	if (until && !previousUntil) {
		const seconds = Math.max(1, Math.ceil((until - now) / 1000));
		const unit = seconds === 1 ? "second" : "seconds";

		return `Openverse is limiting requests from your network. New searches resume in about ${seconds} ${unit}.`;
	}

	if (!until && previousUntil) return "Searches are available again.";

	return null;
}

/**
 * Text for a polite live region: set once when a cooldown starts and once
 * when it ends, then cleared so the stale message is not found later.
 */
export function useRateLimitAnnouncement() {
	const until = useCooldownUntil();
	const [seenUntil, setSeenUntil] = useState(until);
	const [message, setMessage] = useState("");

	// Compare during render, so the message changes in the same commit as the
	// cooldown rather than one effect later.
	if (until !== seenUntil) {
		setSeenUntil(until);

		const next = rateLimitAnnouncement(seenUntil, until, Date.now());
		if (next) setMessage(next);
	}

	useEffect(() => {
		if (!message) return;

		const timer = setTimeout(() => setMessage(""), ANNOUNCEMENT_MS);

		return () => clearTimeout(timer);
	}, [message]);

	return message;
}
