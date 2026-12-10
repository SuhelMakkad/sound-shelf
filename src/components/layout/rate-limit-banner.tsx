import { Hourglass } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import {
	useRateLimitAnnouncement,
	useRateLimitRemaining,
} from "#/hooks/use-rate-limit";
import { duration, ease, transition } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";

/**
 * Opens and closes smoothly so the page below slides rather than jumps.
 * Only the banner appearing or leaving animates; the countdown never does.
 *
 * The visible countdown is plain text, so screen readers can find it but are
 * not told about every tick. A separate live region, always mounted so the
 * change is heard, speaks once when the cooldown starts and once when it ends.
 */
export function RateLimitBanner() {
	const remaining = useRateLimitRemaining();
	const announcement = useRateLimitAnnouncement();
	const { ready, reduced } = useMotionPolicy();
	const fold = reduced ? { duration: 0 } : undefined;
	const fade = reduced ? transition.reducedFade : undefined;

	return (
		<>
			<output className="sr-only">{announcement}</output>

			<AnimatePresence initial={false}>
				{remaining > 0 && (
					<m.div
						key="rate-limit"
						className="overflow-hidden"
						initial={ready ? { height: 0, opacity: 0 } : false}
						animate={{
							height: "auto",
							opacity: 1,
							transition: {
								height: fold ?? { duration: 0.22, ease: ease.out },
								opacity: fade ?? { duration: duration.swap, ease: ease.out },
							},
						}}
						exit={{
							height: 0,
							opacity: 0,
							transition: {
								height: fold ?? { duration: duration.reveal, ease: ease.in },
								opacity: fade ?? { duration: 0.1, ease: ease.in },
							},
						}}
					>
						<div className="border-b bg-primary/10 text-sm">
							<p className="page flex items-center gap-2 py-2">
								<Hourglass className="size-4 shrink-0 text-primary" />
								<span>
									Openverse is limiting requests from your network. New searches
									resume in{" "}
									<strong className="tabular-nums">{remaining}s</strong>
									{"; everything already loaded still plays."}
								</span>
							</p>
						</div>
					</m.div>
				)}
			</AnimatePresence>
		</>
	);
}
