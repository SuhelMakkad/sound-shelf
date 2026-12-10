import { AudioWaveform, Mic, Music } from "lucide-react";
import { useState } from "react";
import { type Audio, isSensitive } from "#/lib/openverse";
import { cn } from "#/lib/utils";

function hueFromId(id: string) {
	let hash = 0;
	for (let i = 0; i < id.length; i++)
		hash = (hash * 31 + id.charCodeAt(i)) >>> 0;

	return hash % 360;
}

function SourceIcon({
	source,
	className,
}: {
	source: string | null;
	className?: string;
}) {
	if (source === "freesound") return <AudioWaveform className={className} />;
	if (source === "wikimedia_audio") return <Mic className={className} />;

	return <Music className={className} />;
}

interface ArtworkProps {
	track: Pick<Audio, "id" | "thumbnail" | "source"> &
		Partial<Pick<Audio, "mature" | "unstable__sensitivity">>;
	className?: string;
	iconClassName?: string;
	/** Above-the-fold artwork loads at once instead of lazily. */
	loading?: "eager" | "lazy";
	/** Marks the artwork as a hero part; see hero-transition.ts. */
	"data-hero"?: string;
}

/**
 * Track artwork. Most Freesound and Wikimedia items have no thumbnail, so
 * they get a gradient generated from the track id: stable and distinct.
 * Tracks flagged as sensitive get the gradient too, never their image.
 */
export function Artwork({
	track,
	className,
	iconClassName,
	loading = "lazy",
	"data-hero": hero,
}: ArtworkProps) {
	// Remember which URL failed, so a persistent artwork slot (the player)
	// still tries the next track's image.
	const [failedSrc, setFailedSrc] = useState<string | null>(null);
	const hue = hueFromId(track.id);
	const src = isSensitive(track) ? null : track.thumbnail;

	return (
		<div
			data-hero={hero}
			className={cn(
				"relative aspect-square shrink-0 overflow-hidden bg-muted",
				className,
			)}
			style={{
				background: `linear-gradient(135deg, oklch(0.62 0.14 ${hue}), oklch(0.38 0.11 ${(hue + 50) % 360}))`,
			}}
		>
			{src && src !== failedSrc ? (
				<img
					src={src}
					alt=""
					loading={loading}
					decoding="async"
					onError={() => setFailedSrc(src)}
					className="size-full object-cover"
				/>
			) : (
				<div className="flex size-full items-center justify-center text-white/80">
					<SourceIcon
						source={track.source}
						className={cn("size-[38%]", iconClassName)}
					/>
				</div>
			)}
		</div>
	);
}
