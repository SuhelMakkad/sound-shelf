import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "#/components/ui/button";

interface CarouselProps {
	title: string;
	description?: string;
	actions?: ReactNode;
	children: ReactNode;
}

/** One responsive row. Native snapping supports trackpads, touch and focus. */
export function Carousel({
	title,
	description,
	actions,
	children,
}: CarouselProps) {
	const row = useRef<HTMLDivElement>(null);
	const [edges, setEdges] = useState({ start: true, end: false });

	useEffect(() => {
		const element = row.current;
		if (!element) return;
		const sync = () => {
			const start = element.scrollLeft < 1;
			const end =
				element.scrollWidth - element.clientWidth - element.scrollLeft < 1;
			setEdges((previous) =>
				previous.start === start && previous.end === end
					? previous
					: { start, end },
			);
		};
		const observer = new ResizeObserver(sync);
		observer.observe(element);
		element.addEventListener("scroll", sync);
		sync();
		return () => {
			observer.disconnect();
			element.removeEventListener("scroll", sync);
		};
	}, []);

	function move(direction: number) {
		const element = row.current;
		if (!element) return;
		element.scrollBy({
			left: direction * element.clientWidth * 0.88,
			behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
				? "instant"
				: "smooth",
		});
	}

	return (
		<section aria-label={title}>
			<header className="mb-4 flex min-h-8 items-center justify-between gap-2 sm:min-h-9">
				<div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-0.5">
					<h2 className="shelf-title">{title}</h2>
					{description && (
						<p className="text-sm text-muted-foreground max-sm:sr-only">
							{description}
						</p>
					)}
				</div>
				<div className="flex shrink-0 items-center gap-2">
					{actions}
					{!(edges.start && edges.end) && (
						<div className="flex gap-2">
							<Button
								variant="outline"
								size="icon-sm"
								className="rounded-full sm:size-9"
								disabled={edges.start}
								aria-label="Scroll left"
								onClick={() => move(-1)}
							>
								<ChevronLeft className="size-[1.125rem]" />
							</Button>
							<Button
								variant="outline"
								size="icon-sm"
								className="rounded-full sm:size-9"
								disabled={edges.end}
								aria-label="Scroll right"
								onClick={() => move(1)}
							>
								<ChevronRight className="size-[1.125rem]" />
							</Button>
						</div>
					)}
				</div>
			</header>
			<div ref={row} className="shelf-row">
				{children}
			</div>
		</section>
	);
}
