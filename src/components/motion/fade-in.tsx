import type { HTMLMotionProps } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import { transition } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";

/**
 * Whether `pending` has been true while this component was mounted. Content
 * that arrived after a wait fades in; content already in the cache shows at
 * once, without a flash.
 */
export function useArrivedAfterWait(pending: boolean) {
	const [waited, setWaited] = useState(pending);

	if (pending && !waited) setWaited(true);

	return waited;
}

interface FadeInProps extends HTMLMotionProps<"div"> {
	/** Off: render in place with no entrance. */
	enabled?: boolean;
	/** Pixels to rise while fading in. */
	rise?: number;
}

/** A region that fades in when it mounts. */
export function FadeIn({ enabled = true, rise = 0, ...props }: FadeInProps) {
	const { ready, reduced } = useMotionPolicy();

	return (
		<m.div
			initial={ready && enabled ? { opacity: 0, y: rise } : false}
			animate={{ opacity: 1, y: 0 }}
			transition={reduced ? transition.reducedFade : transition.reveal}
			{...props}
		/>
	);
}
