import { Heart } from "lucide-react";
import type { TargetAndTransition } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { trackEvent, trackParams } from "#/lib/analytics";
import { duration, ease } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";
import type { Audio } from "#/lib/openverse";
import { displayTitle } from "#/lib/openverse";
import { cn } from "#/lib/utils";
import { notifyUnsaved } from "../notify-unsaved";
import { library, MAX_LIKED, useIsLiked } from "../store";

/** A small squash, then an overshoot: the one playful moment in the app. */
const HEART_POP = {
	scale: [1, 0.9, 1.18, 1],
	transition: {
		duration: duration.like,
		times: [0, 0.2, 0.55, 1],
		ease: "easeOut",
	},
} satisfies TargetAndTransition;

/** Unliking gets a quieter dip. */
const HEART_DIP = {
	scale: [1, 0.92, 1],
	transition: { duration: duration.swap, ease: "easeOut" },
} satisfies TargetAndTransition;

interface LikeButtonProps {
	track: Audio;
	className?: string;
	size?: "icon-sm" | "icon" | "icon-lg";
	/** Called after a click changed the like, with the new state. */
	onToggled?: (liked: boolean) => void;
}

export function LikeButton({
	track,
	className,
	size = "icon-sm",
	onToggled,
}: LikeButtonProps) {
	const liked = useIsLiked(track.id);
	const title = displayTitle(track);
	const { ready, reduced } = useMotionPolicy();
	// Each click that changes the like remounts the heart with a fresh pop.
	// Only the heart that was clicked reacts; other copies just change fill.
	const [pop, setPop] = useState<{ id: number; liked: boolean }>();

	return (
		<Button
			type="button"
			variant="ghost"
			size={size}
			aria-pressed={liked}
			aria-label={
				liked ? `Remove ${title} from Liked` : `Add ${title} to Liked`
			}
			title={liked ? "Remove from Liked" : "Add to Liked"}
			onClick={() => {
				const result = library.toggleLike(track);

				if (result !== "full") {
					setPop((previous) => ({
						id: (previous?.id ?? 0) + 1,
						liked: !liked,
					}));
					onToggled?.(!liked);
					trackEvent(liked ? "unlike_track" : "like_track", trackParams(track));
				}

				if (result === "full") {
					toast.error("Your Liked list is full", {
						description: `You can keep up to ${MAX_LIKED} liked tracks on this device. Remove one to add another.`,
					});
				}

				if (result === "unsaved") notifyUnsaved();
			}}
			className={cn(
				"rounded-full text-muted-foreground hover:text-foreground",
				liked && "text-primary hover:text-primary",
				className,
			)}
		>
			<m.span
				key={pop?.id ?? 0}
				className="relative flex"
				animate={pop ? (pop.liked ? HEART_POP : HEART_DIP) : undefined}
			>
				<Heart
					className={cn(
						"fill-transparent transition-[fill] duration-150",
						liked && "fill-current",
					)}
				/>
				{pop?.liked && ready && !reduced && (
					<m.span
						aria-hidden
						className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-current"
						initial={{ scale: 0.6, opacity: 0.45 }}
						animate={{ scale: 1.35, opacity: 0 }}
						transition={{ duration: 0.45, ease: ease.out }}
					/>
				)}
			</m.span>
		</Button>
	);
}
