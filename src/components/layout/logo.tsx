import { cn } from "#/lib/utils";

/** The 16px variant in public/favicon.svg has a wider wave and eye. */
export function LogoMark({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 48 48"
			fill="currentColor"
			aria-hidden="true"
			className={cn(
				"size-[1.7em] shrink-0 overflow-visible text-[#d94710] dark:text-primary",
				"origin-center transition-transform duration-300 ease-smooth-out motion-safe:group-hover/logo:-translate-y-px motion-safe:group-hover/logo:-rotate-6",
				className,
			)}
		>
			<path
				fillRule="evenodd"
				d="M.3 11.5c-.4-.7.1-1.1.7-.9C8.2 13 10.1 18.5 14.5 18.5 20.1 18.5 19.3 8 29 8c1.9 0 3.4.5 4.9 1.4l4.7-2c.6-.3 1.2.2.8.9l-2.8 4.8 4.6-.2c.7 0 1 .6.4 1.2l-3.3 3.1c-1.9 1.8-.6 4.1-.6 7.2C35.5 28 32 30.6 28 30.6c-6.8 0-9-8.4-16.5-8.4-3.8 0-6.9 2.4-8.7 5.9C2 21.5 3 16.7.3 11.5Z M29 13a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z"
			/>
			<path d="M3.4 31.2C5.7 28.6 8.2 27 11.4 27 18 27 20.7 35.5 27.8 35.5c4.2 0 7.7-3.4 9.8-7.7C36.6 37.5 29.2 45 20.2 45 12 45 5.3 39 3.4 31.2Z" />
			{/* Scale from the viewBox center so the chirps drift away from the beak. */}
			<path
				className="origin-center transition-transform duration-300 ease-smooth-out motion-safe:group-hover/logo:scale-115 motion-safe:group-hover/logo:delay-50"
				d="M41 5.8 43.4 2.4a1.9 1.9 0 1 1 2.7 2.7l-3.4 2.4C41.5 8.4 40.1 7 41 5.8Z M43.8 9.2 46 8.1a1.6 1.6 0 1 1 .8 3l-2.6.2c-1.3.1-1.6-1.6-.4-2.1Z"
			/>
		</svg>
	);
}

export function LogoWordmark({ className }: { className?: string }) {
	return (
		<span
			className={cn(
				"font-display leading-none font-extrabold tracking-[-0.05em] whitespace-nowrap",
				className,
			)}
		>
			Sound Shelf
		</span>
	);
}
