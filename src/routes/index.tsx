import { createFileRoute } from "@tanstack/react-router";
import { FeaturedShelf } from "#/features/discover/components/featured-shelf";
import { QuickSearches } from "#/features/discover/components/quick-searches";
import { RecentlyPlayedShelf } from "#/features/discover/components/recently-played-shelf";
import { TopicGrid } from "#/features/discover/components/topic-grid";
import { SearchBox } from "#/features/search/components/search-box";
import { pageHead, SITE_DESCRIPTION, SITE_TITLE } from "#/lib/seo";

export const Route = createFileRoute("/")({
	head: () =>
		pageHead({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" }),
	component: DiscoverPage,
});

function DiscoverPage() {
	return (
		<div className="ambient-glow">
			<div className="page flex flex-col gap-14 pt-12 sm:pt-20">
				<section className="mx-auto flex w-full max-w-3xl flex-col items-center text-center">
					<p className="mb-4 text-xs font-bold tracking-[0.2em] text-primary uppercase">
						Free · Openly licensed · No sign-up
					</p>
					<h1 className="font-display text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
						Find a sound. Press play.
					</h1>
					<p className="mt-4 max-w-xl text-base text-pretty text-muted-foreground sm:text-lg">
						Millions of songs, sound effects and recordings from Jamendo,
						Freesound and Wikimedia Commons, free to listen to and reuse.
					</p>

					<SearchBox size="lg" className="mt-8 w-full" />
					<QuickSearches className="mt-5 justify-center" />
				</section>

				<RecentlyPlayedShelf />
				<FeaturedShelf />

				<section aria-labelledby="explore-heading">
					<h2
						id="explore-heading"
						className="mb-1 font-display text-2xl font-semibold tracking-tight"
					>
						Explore
					</h2>
					<p className="mb-5 text-sm text-muted-foreground">
						Start from a mood, a place or a kind of sound.
					</p>
					<TopicGrid />
				</section>
			</div>
		</div>
	);
}
