import { ScrollArea as ScrollAreaPrimitive } from "radix-ui";
import type * as React from "react";
import { cn } from "#/lib/utils";

type ScrollOrientation = "vertical" | "horizontal" | "both";

/** Data attributes, like the router's `data-scroll-restoration-id`. */
type DataAttributes = { [attribute: `data-${string}`]: string | undefined };

type ViewportProps = React.ComponentProps<typeof ScrollAreaPrimitive.Viewport> &
	DataAttributes;

interface ScrollAreaProps
	extends React.ComponentProps<typeof ScrollAreaPrimitive.Root> {
	/** Which scrollbars to draw; the other axis does not scroll. */
	orientation?: ScrollOrientation;
	/** Props for the element that actually scrolls: its ref, id or classes. */
	viewportProps?: ViewportProps;
	scrollbarClassName?: string;
}

/**
 * A scrolling region with slim, themed scrollbars that show while the
 * pointer is over it or it is scrolling. Scrolling itself stays native
 * (wheel, touch, keyboard, scroll snap); only the bars are drawn by us.
 */
function ScrollArea({
	className,
	children,
	orientation = "vertical",
	viewportProps,
	scrollbarClassName,
	...props
}: ScrollAreaProps) {
	const { className: viewportClassName, ...viewportRest } = viewportProps ?? {};

	return (
		<ScrollAreaPrimitive.Root
			data-slot="scroll-area"
			className={cn("relative min-h-0", className)}
			{...props}
		>
			<ScrollAreaPrimitive.Viewport
				data-slot="scroll-area-viewport"
				className={cn(
					// Radix wraps the content in a `display: table` box that grows to
					// fit it, which stops `truncate` from ever cutting text off.
					"size-full rounded-[inherit] [&>div]:block!",
					// Inset: a ring outside would be clipped when the area fills its
					// container, as the page and the sheet do.
					"outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
					viewportClassName,
				)}
				{...viewportRest}
			>
				{children}
			</ScrollAreaPrimitive.Viewport>

			{orientation !== "horizontal" && (
				<ScrollBar orientation="vertical" className={scrollbarClassName} />
			)}
			{orientation !== "vertical" && (
				<ScrollBar orientation="horizontal" className={scrollbarClassName} />
			)}
			<ScrollAreaPrimitive.Corner />
		</ScrollAreaPrimitive.Root>
	);
}

function ScrollBar({
	className,
	orientation = "vertical",
	...props
}: React.ComponentProps<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>) {
	return (
		<ScrollAreaPrimitive.ScrollAreaScrollbar
			data-slot="scroll-area-scrollbar"
			orientation={orientation}
			className={cn(
				"z-10 flex touch-none p-0.5 select-none data-[state=hidden]:animate-out data-[state=hidden]:fade-out-0 data-[state=hidden]:duration-200 data-[state=visible]:animate-in data-[state=visible]:fade-in-0 data-[state=visible]:duration-100",
				// No height: Radix pins it with top and bottom insets, so margins
				// can shorten it (see .app-scroll in styles.css).
				orientation === "vertical" && "w-2.5",
				orientation === "horizontal" && "h-2.5 flex-col",
				className,
			)}
			{...props}
		>
			<ScrollAreaPrimitive.ScrollAreaThumb
				data-slot="scroll-area-thumb"
				className="relative flex-1 rounded-full bg-muted-foreground/35 transition-colors duration-150 hover:bg-muted-foreground/60 active:bg-muted-foreground/70"
			/>
		</ScrollAreaPrimitive.ScrollAreaScrollbar>
	);
}

export { ScrollArea, ScrollBar };
