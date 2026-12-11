import { createFileRoute } from "@tanstack/react-router";
import { DiscoverHero } from "#/features/discover/components/discover-hero";
import { FeaturedShelf } from "#/features/discover/components/featured-shelf";
import { RecentlyPlayedShelf } from "#/features/discover/components/recently-played-shelf";
import { TopicGrid } from "#/features/discover/components/topic-grid";
import { pageHead, SITE_DESCRIPTION, SITE_TITLE } from "#/lib/seo";

export const Route = createFileRoute("/")({
	head: () =>
		pageHead({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" }),
	component: DiscoverPage,
});

function DiscoverPage() {
	return (
		<div className="page discover">
			<DiscoverHero />
			<TopicGrid />
			<FeaturedShelf />
			<RecentlyPlayedShelf />
		</div>
	);
}
