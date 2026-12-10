import { Hourglass } from "lucide-react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useRateLimitRemaining } from "#/hooks/use-rate-limit";
import { duration, ease } from "#/lib/motion";

/**
 * Opens and closes smoothly so the page below slides rather than jumps.
 * Only the banner appearing or leaving animates; the countdown never does.
 */
export function RateLimitBanner() {
	const remaining = useRateLimitRemaining();
	const reduceMotion = useReducedMotion();
	const fold = reduceMotion ? { duration: 0 } : undefined;

	return (
		<AnimatePresence initial={false}>
			{remaining > 0 && (
				<m.div
					key="rate-limit"
					className="overflow-hidden"
					initial={{ height: 0, opacity: 0 }}
					animate={{
						height: "auto",
						opacity: 1,
						transition: {
							height: fold ?? { duration: 0.22, ease: ease.out },
							opacity: { duration: duration.swap, ease: ease.out },
						},
					}}
					exit={{
						height: 0,
						opacity: 0,
						transition: {
							height: fold ?? { duration: duration.reveal, ease: ease.in },
							opacity: { duration: 0.1, ease: ease.in },
						},
					}}
				>
					<output className="block border-b bg-primary/10 text-sm">
						<p className="page flex items-center gap-2 py-2">
							<Hourglass className="size-4 shrink-0 text-primary" />
							<span>
								Openverse is limiting requests from your network. New searches
								resume in <strong className="tabular-nums">{remaining}s</strong>
								; everything already loaded still plays.
							</span>
						</p>
					</output>
				</m.div>
			)}
		</AnimatePresence>
	);
}
