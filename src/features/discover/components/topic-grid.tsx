import { Link } from "@tanstack/react-router";
import { Carousel } from "#/components/ui/carousel";
import { TOPICS } from "../content";

export function TopicGrid() {
	return (
		<Carousel title="Browse by category">
			{TOPICS.map(({ title, description, icon: Icon, image, search }) => (
				<Link
					key={title}
					to="/search"
					search={search}
					title={description}
					className="topic-card group relative isolate flex items-end overflow-hidden rounded-2xl bg-muted text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
				>
					<img
						src={`/images/${image}.webp`}
						alt=""
						width="504"
						height="332"
						loading="lazy"
						className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-500 ease-smooth-out motion-safe:group-hover:scale-[1.07]"
					/>
					<span className="absolute inset-0 -z-10 bg-linear-to-t from-black/90 via-black/15 to-transparent" />
					<span className="flex items-center gap-2 font-display font-semibold tracking-[-0.02em] drop-shadow-md">
						<Icon className="size-[1.15em]" strokeWidth={2.1} />
						{title}
					</span>
				</Link>
			))}
		</Carousel>
	);
}
