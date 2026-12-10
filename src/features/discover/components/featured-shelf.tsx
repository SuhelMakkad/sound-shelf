import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ErrorState } from "#/components/feedback/error-state";
import { FadeIn, useArrivedAfterWait } from "#/components/motion/fade-in";
import { Button } from "#/components/ui/button";
import { Shelf, ShelfSkeleton } from "#/features/audio/components/shelf";
import { PlayAllButton } from "#/features/audio/components/track-list";
import { audioQueries } from "#/features/audio/queries";
import { featuredShelfFor } from "../content";

/** Today's featured shelf. Reuses the search query, so "See all" opens instantly. */
export function FeaturedShelf() {
	const shelf = useMemo(() => featuredShelfFor(), []);
	const query = useInfiniteQuery(audioQueries.search(shelf.search));
	const tracks = query.data?.pages[0]?.results ?? [];
	const context = `Featured · ${shelf.title}`;
	const reveal = useArrivedAfterWait(query.isPending);

	if (query.isPending)
		return (
			<ShelfSkeleton title={shelf.title} description={shelf.description} />
		);

	if (query.isError) {
		return (
			<section aria-label={shelf.title}>
				<h2 className="mb-4 font-display text-2xl font-semibold">
					{shelf.title}
				</h2>
				<ErrorState
					error={query.error}
					onRetry={() => query.refetch()}
					className="py-10"
				/>
			</section>
		);
	}

	if (tracks.length === 0) return null;

	return (
		<FadeIn enabled={reveal}>
			<Shelf
				title={shelf.title}
				description={shelf.description}
				tracks={tracks}
				context={context}
				actions={
					<>
						<PlayAllButton
							tracks={tracks}
							context={context}
							className="hidden sm:inline-flex"
						/>
						<Button asChild variant="ghost" size="sm" className="rounded-full">
							<Link to="/search" search={shelf.search}>
								See all
							</Link>
						</Button>
					</>
				}
			/>
		</FadeIn>
	);
}
