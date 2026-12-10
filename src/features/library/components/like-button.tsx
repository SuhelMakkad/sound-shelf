import { Heart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import type { Audio } from "#/lib/openverse";
import { displayTitle } from "#/lib/openverse";
import { cn } from "#/lib/utils";
import { library, MAX_LIKED, useIsLiked } from "../store";

interface LikeButtonProps {
	track: Audio;
	className?: string;
	size?: "icon-sm" | "icon" | "icon-lg";
}

export function LikeButton({
	track,
	className,
	size = "icon-sm",
}: LikeButtonProps) {
	const liked = useIsLiked(track.id);
	const title = displayTitle(track);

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

				if (result === "full") {
					toast.error("Your Liked list is full", {
						description: `You can keep up to ${MAX_LIKED} liked tracks on this device. Remove one to add another.`,
					});
				}

				if (result === "unsaved") {
					// One toast however many times it happens.
					toast.error("Couldn't save to this device", {
						id: "library-unsaved",
						description:
							"Changes to your Liked list will be lost when you close this tab. Check that this site is allowed to store data.",
					});
				}
			}}
			className={cn(
				"rounded-full text-muted-foreground hover:text-foreground",
				liked && "text-primary hover:text-primary",
				className,
			)}
		>
			<Heart className={cn(liked && "fill-current")} />
		</Button>
	);
}
