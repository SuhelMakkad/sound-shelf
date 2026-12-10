import { Link } from "@tanstack/react-router";
import { type Audio, uniqueTagNames } from "#/lib/openverse";

/** Tags link to a fresh search for that tag (a deliberate switch of search). */
export function TagList({
	track,
	limit = 16,
}: {
	track: Pick<Audio, "tags">;
	limit?: number;
}) {
	const tags = uniqueTagNames(track, limit);
	if (tags.length === 0) return null;

	return (
		<ul className="flex flex-wrap gap-2" aria-label="Tags">
			{tags.map((tag) => (
				<li key={tag}>
					<Link
						to="/search"
						search={{ q: tag }}
						className="inline-flex h-8 items-center rounded-full bg-secondary px-3 text-sm text-secondary-foreground transition-[background-color,scale] duration-150 ease-out hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none motion-safe:active:scale-[0.97] motion-safe:active:duration-75"
					>
						#{tag}
					</Link>
				</li>
			))}
		</ul>
	);
}
