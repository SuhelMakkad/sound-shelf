import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import { distance, duration, ease } from "#/lib/motion";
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
								y: dir * distance.swap,
							}),
							center: {
								opacity: 1,
								y: 0,
								transition: { duration: duration.swap, ease: ease.out },
							},
							exit: (dir: number) => ({
								opacity: 0,
								y: -dir * distance.swap,
								transition: { duration: duration.fast, ease: ease.in },
							}),
						}}
						initial="enter"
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
