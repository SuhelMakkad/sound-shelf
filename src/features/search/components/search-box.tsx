import {
	useHydrated,
	useLocation,
	useNavigate,
	useSearch,
} from "@tanstack/react-router";
import { ArrowRight, Search, X } from "lucide-react";
import { type FormEvent, useEffect, useId, useState } from "react";
import { MAX_QUERY_LENGTH } from "#/lib/openverse";
import { cn } from "#/lib/utils";

interface SearchBoxProps {
	/** Marks this box as the target of the "/" shortcut. */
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
						large
							? "size-[1.35rem] left-4.5 text-stone-600 max-sm:left-3.5 max-sm:size-[1.125rem]"
							: "size-4",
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
					placeholder={large ? "Search music & sounds" : "Search"}
					className={cn(
						"w-full rounded-full border border-input bg-card/70 pr-20 text-foreground shadow-xs transition-[box-shadow,border-color] outline-none placeholder:text-muted-foreground/80 focus:border-ring focus:ring-[3px] focus:ring-ring/40 [&::-webkit-search-cancel-button]:hidden",
						large
							? "h-14 scroll-mt-28 rounded-3xl border-white/30 bg-white pl-10 pr-21 text-base placeholder-shown:pr-14 max-sm:placeholder:text-sm max-[22rem]:placeholder:text-[13px] text-stone-900 shadow-xl placeholder:text-stone-600 sm:h-[3.875rem] sm:pl-13 sm:pr-24 sm:placeholder-shown:pr-18"
							: "h-10 pl-10 pr-10 text-base max-md:placeholder-shown:pr-3 max-md:placeholder:text-sm sm:text-sm",
					)}
				/>

				<div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
					{draft && (
						<button
							type="button"
							aria-label="Clear search"
							onClick={() => setDraft("")}
							className={cn(
								"flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground",
								large && "text-stone-600",
							)}
						>
							<X className="size-4" />
						</button>
					)}
					{global && !large && !draft && (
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
							aria-label="Search"
							className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-colors hover:bg-orange-600 focus-visible:outline-2 focus-visible:outline-orange-800 sm:size-[2.875rem]"
						>
							<ArrowRight className="size-5.5" />
						</button>
					)}
				</div>
			</form>
		</search>
	);
}
