import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart, History } from "lucide-react";
import { AnimatePresence, LayoutGroup } from "motion/react";
import * as m from "motion/react-m";
import { type MouseEvent, useMemo, useState } from "react";
import { EmptyState } from "#/components/feedback/empty-state";
import { AnimatedNumber } from "#/components/motion/animated-number";
import { FadeIn, useArrivedAfterWait } from "#/components/motion/fade-in";
import { Button } from "#/components/ui/button";
import {
	PlayAllButton,
	TrackList,
} from "#/features/audio/components/track-list";
import { LibraryTracksSkeleton } from "#/features/library/components/library-skeleton";
import { notifyUnsaved } from "#/features/library/notify-unsaved";
import { library, useLibrary } from "#/features/library/store";
import { distance, spring, transition } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";
import { pageHead } from "#/lib/seo";
import { cn } from "#/lib/utils";

type LibraryTab = "liked" | "history";

export const Route = createFileRoute("/library")({
	validateSearch: (raw: Record<string, unknown>): { tab?: LibraryTab } =>
		raw.tab === "history" ? { tab: "history" } : {},
	// Saved on this device only: nothing here for search engines.
	head: () =>
		pageHead({
			title: "Library · Sound Shelf",
			description:
				"Your liked tracks and listening history on Sound Shelf, saved on this device.",
			path: "/library",
			index: "noindex",
		}),
	component: LibraryPage,
});

const SECTIONS_LABEL = "Library sections";

/** Focus the selected section link, e.g. when the list under it empties. */
function focusActiveSection() {
	document
		.querySelector<HTMLElement>(
			`nav[aria-label="${SECTIONS_LABEL}"] [aria-current="page"]`,
		)
		?.focus();
}

/**
 * An unliked row leaves the Liked list. If focus was in it, move focus to
 * the next row's heart, else the previous row's, else the section link, so
 * keyboard users keep their place.
 */
function focusAfterUnlike(row: HTMLLIElement) {
	if (!row.contains(document.activeElement)) return;

	for (const step of [
		"nextElementSibling",
		"previousElementSibling",
	] as const) {
		let sibling = row[step];

		// Rows that are still fading out are inert.
		while (sibling?.hasAttribute("inert")) sibling = sibling[step];

		const heart = sibling?.querySelector<HTMLElement>("button[aria-pressed]");

		if (heart) {
			heart.focus();
			return;
		}
	}

	focusActiveSection();
}

function LibraryPage() {
	const { tab = "liked" } = Route.useSearch();
	const hydrated = useLibrary((state) => state.hydrated);
	const likedCount = useLibrary((state) => state.liked.length);
	const historyCount = useLibrary((state) => state.history.length);

	// The list fades in after a cold load reads storage, and when the
	// section changes; returning to the page shows it at once.
	const loadedLate = useArrivedAfterWait(!hydrated);
	const [shownTab, setShownTab] = useState({ tab, changed: false });

	if (shownTab.tab !== tab) setShownTab({ tab, changed: true });

	return (
		<div className="page inner-page">
			<header className="page-banner library-banner mb-6">
				<h1 className="font-display text-4xl font-bold tracking-[-0.045em] sm:text-5xl">
					Your library
				</h1>
				<p className="mt-3 max-w-[25rem] text-sm text-balance sm:text-base">
					Your likes and listening history are saved on this device until you
					clear your browser data.
				</p>
			</header>

			<LayoutGroup id="library-sections">
				<nav aria-label={SECTIONS_LABEL} className="mb-6 flex flex-wrap gap-2">
					<TabLink
						tab="liked"
						active={tab === "liked"}
						icon={Heart}
						label="Liked"
						count={hydrated ? likedCount : null}
					/>
					<TabLink
						tab="history"
						active={tab === "history"}
						icon={History}
						label="Recently played"
						count={hydrated ? historyCount : null}
					/>
				</nav>
			</LayoutGroup>

			{!hydrated ? (
				<LibraryTracksSkeleton />
			) : (
				<FadeIn key={tab} enabled={loadedLate || shownTab.changed}>
					{tab === "liked" ? <LikedTracks /> : <RecentlyPlayed />}
				</FadeIn>
			)}
		</div>
	);
}

function TabLink({
	tab,
	active,
	icon: Icon,
	label,
	count,
}: {
	tab: LibraryTab;
	active: boolean;
	icon: typeof Heart;
	label: string;
	/** Null until the library is read from storage. */
	count: number | null;
}) {
	// Motion reads reduced motion once per element; the pill stays mounted.
	const { reduced } = useMotionPolicy();

	return (
		<Link
			to="/library"
			search={tab === "liked" ? {} : { tab }}
			// Switching sections keeps the page where it is.
			resetScroll={false}
			// Exact, so Liked (no search) isn't also "active" on ?tab=history.
			activeOptions={{ exact: true }}
			aria-current={active ? "page" : undefined}
			className={cn(
				"relative inline-flex h-10 items-center rounded-full border px-3 text-sm font-semibold sm:px-4 text-muted-foreground transition-[color,background-color,border-color] duration-200 ease-out hover:bg-accent hover:text-foreground",
				active &&
					"border-transparent text-primary-foreground hover:bg-transparent hover:text-primary-foreground",
			)}
		>
			{/* One pill slides between the sections. */}
			{active && (
				<m.span
					layoutId="selected-section"
					aria-hidden
					className="absolute -inset-px rounded-full bg-primary"
					transition={reduced ? { duration: 0 } : spring.pill}
				/>
			)}

			<span className="relative flex items-center gap-2">
				<Icon className="size-4" /> {label}
				<span className="min-w-[1ch] opacity-70">
					{count !== null && <AnimatedNumber value={count} />}
				</span>
			</span>
		</Link>
	);
}

/** The list leaves with a short fade before the empty state rises in. */
function useListExit() {
	const { reduced } = useMotionPolicy();

	return {
		opacity: 0,
		transition: reduced ? transition.reducedFade : transition.exit,
	};
}

function LikedTracks() {
	const liked = useLibrary((state) => state.liked);
	const listExit = useListExit();

	return (
		<AnimatePresence mode="wait" initial={false}>
			{liked.length === 0 ? (
				<FadeIn key="empty" rise={distance.row}>
					<EmptyState
						icon={Heart}
						title="No liked tracks yet"
						description="Tap the heart on any track to keep it here."
						action={
							<Button asChild className="mt-2 rounded-full">
								<Link to="/">Explore sounds</Link>
							</Button>
						}
					/>
				</FadeIn>
			) : (
				<m.section key="list" aria-label="Liked tracks" exit={listExit}>
					<div className="mb-3 flex justify-end">
						<PlayAllButton tracks={liked} context="Liked tracks" />
					</div>
					<TrackList
						tracks={liked}
						context="Liked tracks"
						animateRemovals
						onRowUnliked={focusAfterUnlike}
					/>
				</m.section>
			)}
		</AnimatePresence>
	);
}

function RecentlyPlayed() {
	const history = useLibrary((state) => state.history);
	const tracks = useMemo(() => history.map((entry) => entry.track), [history]);
	const listExit = useListExit();

	function clearHistory(event: MouseEvent<HTMLButtonElement>) {
		const hadFocus = event.currentTarget === document.activeElement;

		if (!library.clearHistory()) notifyUnsaved();

		// The button is about to leave with the list.
		if (hadFocus) focusActiveSection();
	}

	return (
		<AnimatePresence mode="wait" initial={false}>
			{tracks.length === 0 ? (
				<FadeIn key="empty" rise={distance.row}>
					<EmptyState
						icon={History}
						title="Nothing played yet"
						description="Tracks you listen to will show up here."
					/>
				</FadeIn>
			) : (
				<m.section key="list" aria-label="Recently played" exit={listExit}>
					<div className="mb-3 flex items-center justify-end gap-2">
						<Button
							variant="ghost"
							className="rounded-full text-muted-foreground"
							onClick={clearHistory}
						>
							Clear history
						</Button>
						<PlayAllButton tracks={tracks} context="Recently played" />
					</div>
					<TrackList tracks={tracks} context="Recently played" />
				</m.section>
			)}
		</AnimatePresence>
	);
}
