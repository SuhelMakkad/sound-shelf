import { cn } from "#/lib/utils";

/** Brand inks shared with `public/favicon.svg`; the tile follows the theme accent. */
const INK = "#1d1a17";
const CREAM = "#f6efe8";

/** Two record sleeves and a vinyl disc standing on a shelf. */
export function LogoMark({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 32 32"
			aria-hidden="true"
			className={cn("size-8 shrink-0", className)}
		>
			<rect width="32" height="32" rx="8" className="fill-primary" />

			<rect x="6.5" y="9" width="3.4" height="15" rx="1.1" fill={CREAM} />
			<rect
				x="11"
				y="9"
				width="3.4"
				height="15"
				rx="1.1"
				fill={CREAM}
				opacity="0.7"
			/>

			<circle cx="21" cy="17" r="7" fill={INK} />
			<circle
				cx="21"
				cy="17"
				r="4.7"
				fill="none"
				stroke={CREAM}
				strokeOpacity="0.22"
				strokeWidth="0.8"
			/>
			<circle cx="21" cy="17" r="2" className="fill-primary" />

			<rect x="4.5" y="24" width="23" height="2.4" rx="1.2" fill={INK} />
		</svg>
	);
}

export function LogoWordmark({ className }: { className?: string }) {
	return (
		<span
			className={cn(
				"font-display text-lg leading-none font-bold tracking-tight",
				className,
			)}
		>
			Sound Shelf
		</span>
	);
}
