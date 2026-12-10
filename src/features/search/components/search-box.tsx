import {
	useHydrated,
	useLocation,
	useNavigate,
	useSearch,
} from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { type FormEvent, useEffect, useId, useState } from "react";
import { MAX_QUERY_LENGTH } from "#/lib/openverse";
import { cn } from "#/lib/utils";

interface SearchBoxProps {
	/** Marks the header box as the target of the "/" shortcut. */
	global?: boolean;
	size?: "default" | "lg";
	className?: string;
}

/**
 * Keeps a local draft and only touches the URL on submit, so typing never
 * spends API requests and every executed search is a Back-able history entry.
 */
export function SearchBox({
	global = false,
	size = "default",
	className,
}: SearchBoxProps) {
	const navigate = useNavigate();
	const pathname = useLocation({ select: (location) => location.pathname });
	const urlQuery = useSearch({
		strict: false,
		select: (search) =>
			typeof search.q === "string" || typeof search.q === "number"
				? String(search.q)
				: "",
	});
	// The header box is part of the prerendered shell, which has no query, so
	// while hydrating it starts empty and the effect below fills it in.
	const hydrated = useHydrated();
	const [draft, setDraft] = useState(() => (hydrated ? urlQuery : ""));
	const inputId = useId();

	// Follow the URL when it changes (Back/Forward, tag links, chips).
	useEffect(() => setDraft(urlQuery), [urlQuery]);

	function onSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		const q = draft.trim() || undefined;
		const onSearchPage = pathname === "/search";

		// On the search page a new query keeps the active filters.
		navigate({
			to: "/search",
			search: (previous) => (onSearchPage ? { ...previous, q } : { q }),
		});
	}

	const large = size === "lg";

	return (
		<search className={cn("relative block", className)}>
			<form onSubmit={onSubmit}>
				<label htmlFor={inputId} className="sr-only">
					Search free music, sounds and recordings
				</label>
				<Search
					className={cn(
						"pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground",
						large ? "size-5 left-5" : "size-4",
					)}
				/>
				<input
					id={inputId}
					type="search"
					enterKeyHint="search"
					autoComplete="off"
					spellCheck={false}
					maxLength={MAX_QUERY_LENGTH}
					data-global-search={global || undefined}
					value={draft}
					onChange={(event) => setDraft(event.target.value)}
					placeholder={
						large
							? "Try “rain on a tin roof”, “lo-fi piano” or “birdsong”"
							: "Search sounds and music"
					}
					className={cn(
						"w-full rounded-full border border-input bg-card/70 pr-20 text-foreground shadow-xs transition-[box-shadow,border-color] outline-none placeholder:text-muted-foreground/80 focus:border-ring focus:ring-[3px] focus:ring-ring/40 [&::-webkit-search-cancel-button]:hidden",
						large ? "h-14 pl-13 text-base sm:text-lg" : "h-10 pl-10 text-sm",
					)}
				/>

				<div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
					{draft && (
						<button
							type="button"
							aria-label="Clear search"
							onClick={() => setDraft("")}
							className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
						>
							<X className="size-4" />
						</button>
					)}
					{global && !draft && (
						<kbd
							className="hidden h-6 items-center rounded-md border px-2 font-sans text-[11px] text-muted-foreground md:inline-flex"
							aria-hidden
						>
							/
						</kbd>
					)}
					{large && (
						<button
							type="submit"
							className="h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
						>
							Search
						</button>
					)}
				</div>
			</form>
		</search>
	);
}
