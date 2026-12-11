import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { distance, duration, ease, transition } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";
import { cn } from "#/lib/utils";

interface SwapProps {
	/** Changing it swaps the content; the same value never re-animates. */
	id: string;
	children: ReactNode;
	className?: string;
}

/** Stacks every child in one grid cell, so old and new overlap during a swap. */
const STACK = "grid *:[grid-area:1/1]";

/**
 * Cross-fades icons that share a slot, like play, pause and loading. The
 * scale lives on an HTML wrapper, so the SVG inside stays crisp.
 */
export function IconSwap({ id, children, className }: SwapProps) {
	const { ready, reduced } = useMotionPolicy();
	// Explicit, because Motion reads the setting once per element, and the
	// icon leaving may have mounted before reduced motion was turned on.
	const shrink = reduced ? 1 : 0.6;

	return (
		<span className={cn(STACK, "place-items-center", className)}>
			<AnimatePresence initial={false}>
				<m.span
					key={id}
					className="flex items-center justify-center"
					initial={ready ? { opacity: 0, scale: shrink } : false}
					animate={{
						opacity: 1,
						scale: 1,
						transition: reduced
							? transition.reducedFade
							: { duration: duration.swap, ease: ease.out },
					}}
					exit={{
						opacity: 0,
						scale: shrink,
						transition: reduced ? transition.reducedFade : transition.exit,
					}}
				>
					{children}
				</m.span>
			</AnimatePresence>
		</span>
	);
}

/**
 * Fades new artwork in over the old one, which stays opaque underneath until
 * it is covered, so the slot never flashes empty between tracks.
 */
export function ArtworkSwap({ id, children, className }: SwapProps) {
	const { ready, reduced } = useMotionPolicy();
	const fadeIn = reduced ? transition.reducedFade : transition.reveal;

	return (
		<span className={cn(STACK, className)}>
			<AnimatePresence initial={false}>
				<m.span
					key={id}
					className="grid"
					initial={ready ? { opacity: 0 } : false}
					animate={{ opacity: 1, transition: fadeIn }}
					exit={{
						opacity: 0,
						transition: { duration: 0, delay: fadeIn.duration },
					}}
				>
					{children}
				</m.span>
			</AnimatePresence>
		</span>
	);
}

/**
 * New text rises a few pixels into place; the old text leaves at once, so
 * two different strings never overlap. Truncates like `truncate`.
 */
export function TextSwap({ id, children, className }: SwapProps) {
	const { ready, reduced } = useMotionPolicy();

	return (
		<m.span
			key={id}
			className={cn("block truncate", className)}
			initial={ready ? { opacity: 0, y: distance.swap } : false}
			animate={{ opacity: 1, y: 0 }}
			transition={reduced ? transition.reducedFade : transition.reveal}
		>
			{children}
		</m.span>
	);
}
