import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { distance, duration, ease } from "#/lib/motion";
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
	return (
		<span className={cn(STACK, "place-items-center", className)}>
			<AnimatePresence initial={false}>
				<m.span
					key={id}
					className="flex items-center justify-center"
					initial={{ opacity: 0, scale: 0.6 }}
					animate={{
						opacity: 1,
						scale: 1,
						transition: { duration: duration.swap, ease: ease.out },
					}}
					exit={{
						opacity: 0,
						scale: 0.6,
						transition: { duration: duration.fast, ease: ease.in },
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
	return (
		<span className={cn(STACK, className)}>
			<AnimatePresence initial={false}>
				<m.span
					key={id}
					className="grid"
					initial={{ opacity: 0 }}
					animate={{
						opacity: 1,
						transition: { duration: duration.reveal, ease: ease.out },
					}}
					exit={{
						opacity: 0,
						transition: { duration: 0, delay: duration.reveal },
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
	return (
		<m.span
			key={id}
			className={cn("block truncate", className)}
			initial={{ opacity: 0, y: distance.swap }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: duration.reveal, ease: ease.out }}
		>
			{children}
		</m.span>
	);
}
