/**
 * Openverse rate-limits anonymous clients per IP (100/min, 1000/day). After a
 * 429 we stop sending metadata requests for a cooldown so we do not dig the
 * hole deeper; cached browsing and current playback keep working.
 *
 * The API does not expose `Retry-After` to cross-origin JavaScript, so a
 * conservative default applies when the header is unreadable.
 */

export const DEFAULT_COOLDOWN_SECONDS = 60;

type Listener = () => void;

let cooldownUntil = 0;
let cooldownId = 0;
const listeners = new Set<Listener>();

function notify() {
	for (const listener of listeners) listener();
}

export function startRateLimitCooldown(retryAfterSeconds: number | null) {
	const now = Date.now();
	const seconds = retryAfterSeconds ?? DEFAULT_COOLDOWN_SECONDS;
	const until = now + Math.max(1, seconds) * 1000;
	if (until <= cooldownUntil) return;

	// Concurrent requests can extend the deadline of the same cooldown.
	if (now >= cooldownUntil) cooldownId += 1;
	cooldownUntil = until;
	notify();

	setTimeout(
		() => {
			if (Date.now() >= cooldownUntil) notify();
		},
		until - Date.now() + 50,
	);
}

/** Stable across extensions, zero while requests are allowed. */
export function getRateLimitCooldownId() {
	return getRateLimitCooldownUntil() ? cooldownId : 0;
}

/** Seconds left in the current cooldown, or 0 when requests are allowed. */
export function getRateLimitRemaining(now = Date.now()) {
	return cooldownUntil > now ? Math.ceil((cooldownUntil - now) / 1000) : 0;
}

/** Epoch ms when the current cooldown ends; 0 when there is none. */
export function getRateLimitCooldownUntil() {
	return cooldownUntil > Date.now() ? cooldownUntil : 0;
}

export function subscribeRateLimit(listener: Listener) {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
}

/** Test helper. */
export function resetRateLimit() {
	cooldownUntil = 0;
	notify();
}
