import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { TOPICS } from "../content";

export function TopicGrid() {
	return (
		<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{TOPICS.map(({ title, description, icon: Icon, hue, search }) => (
				<li key={title}>
					<Link
						to="/search"
						search={search}
						className="group/topic relative flex h-full items-center gap-4 overflow-hidden rounded-2xl border bg-card p-4 transition duration-200 ease-smooth-out hover:border-transparent hover:shadow-lg focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.99] motion-safe:active:duration-75"
					>
						<span
							aria-hidden
							className="absolute inset-0 opacity-0 transition-opacity duration-200 group-hover/topic:opacity-100"
							style={{
								background: `linear-gradient(120deg, oklch(0.6 0.13 ${hue} / 0.16), transparent 70%)`,
							}}
						/>
						<span
							className="relative flex size-12 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
							style={{
								background: `linear-gradient(135deg, oklch(0.65 0.14 ${hue}), oklch(0.45 0.13 ${(hue + 40) % 360}))`,
							}}
						>
							<Icon className="size-5" />
						</span>
						<span className="relative min-w-0 flex-1">
							<span className="block font-semibold">{title}</span>
							<span className="block truncate text-sm text-muted-foreground">
								{description}
							</span>
						</span>
						<ArrowUpRight className="relative size-4 shrink-0 text-muted-foreground transition-[translate,color] duration-200 ease-smooth-out group-hover/topic:text-foreground motion-safe:group-hover/topic:translate-x-0.5 motion-safe:group-hover/topic:-translate-y-0.5" />
					</Link>
				</li>
			))}
		</ul>
	);
}
