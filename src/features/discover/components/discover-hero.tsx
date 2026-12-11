import { SearchBox } from "#/features/search/components/search-box";
import { QuickSearches } from "./quick-searches";

export function DiscoverHero() {
	return (
		<section className="discover-hero">
			<div className="hero-content">
				<h1 className="font-display font-bold">
					Find your <span>sound.</span>
				</h1>
				<p>
					Explore millions of free, openly licensed songs, sound effects and
					recordings.
				</p>
				<SearchBox global size="lg" className="mt-6 w-full sm:mt-7" />
				<QuickSearches compact className="mt-4" />
			</div>
		</section>
	);
}
