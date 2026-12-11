import { useState } from "react";
import { type Audio, isSensitive } from "#/lib/openverse";
import { cn } from "#/lib/utils";

/** Pick a stable square from the 4 × 4 sheet of abstract sleeve designs. */
function coverStyle(id: string) {
	let hash = 0;
	for (let i = 0; i < id.length; i++)
		hash = (hash * 31 + id.charCodeAt(i)) >>> 0;

	const column = (hash >>> 16) % 4;
	const row = Math.floor(hash / 4) % 4;
	return {
		backgroundPosition: `${(column / 3) * 100}% ${(row / 3) * 100}%`,
		filter: `hue-rotate(${hash % 360}deg)`,
	};
}

interface ArtworkProps {
	track: Pick<Audio, "id" | "thumbnail"> &
		Partial<Pick<Audio, "mature" | "unstable__sensitivity">>;
	className?: string;
	loading?: "eager" | "lazy";
	"data-hero"?: string;
}

/** Missing, broken and sensitive artwork always gets a local cover. */
export function Artwork({
	track,
	className,
	loading = "lazy",
	"data-hero": hero,
}: ArtworkProps) {
	const [failedSrc, setFailedSrc] = useState<string | null>(null);
	const src = isSensitive(track) ? null : track.thumbnail;

	return (
		<div
			data-hero={hero}
			className={cn(
				"relative aspect-square shrink-0 overflow-hidden bg-muted",
				className,
			)}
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
				<span
					aria-hidden="true"
					className="absolute -inset-[2%] bg-[url('/images/covers.webp')] bg-size-[400%]"
					style={coverStyle(track.id)}
				/>
			)}
		</div>
	);
}
