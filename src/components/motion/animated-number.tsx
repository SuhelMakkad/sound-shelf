import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import { distance, duration, ease, transition } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";
import { cn } from "#/lib/utils";

/**
 * A count that rolls a few pixels when it changes: up when it grows, down
 * when it shrinks. Screen readers get the plain number, once.
 */
export function AnimatedNumber({
	value,
	className,
}: {
	value: number;
	className?: string;
}) {
	const [previous, setPrevious] = useState(value);
	const [direction, setDirection] = useState<1 | -1>(1);
	const { ready, reduced } = useMotionPolicy();
	// Explicit, because Motion reads the setting once per element, and the
	// number leaving may have mounted before reduced motion was turned on.
	const roll = reduced ? 0 : distance.swap;

	if (value !== previous) {
		setDirection(value > previous ? 1 : -1);
		setPrevious(value);
	}

	return (
		<span className={cn("inline-grid tabular-nums", className)}>
			<span className="sr-only">{value}</span>
			<span aria-hidden className="grid *:[grid-area:1/1]">
				<AnimatePresence initial={false} custom={direction}>
					<m.span
						key={value}
						custom={direction}
						variants={{
							enter: (dir: number) => ({
								opacity: 0,
								y: dir * roll,
							}),
							center: {
								opacity: 1,
								y: 0,
								transition: reduced
									? transition.reducedFade
									: { duration: duration.swap, ease: ease.out },
							},
							exit: (dir: number) => ({
								opacity: 0,
								y: -dir * roll,
								transition: reduced ? transition.reducedFade : transition.exit,
							}),
						}}
						initial={ready ? "enter" : false}
						animate="center"
						exit="exit"
					>
						{value}
					</m.span>
				</AnimatePresence>
			</span>
		</span>
	);
}
