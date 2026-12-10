import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart, History } from "lucide-react";
import { useMemo } from "react";
import { EmptyState } from "#/components/feedback/empty-state";
import { Button } from "#/components/ui/button";
import {
	PlayAllButton,
	TrackList,
} from "#/features/audio/components/track-list";
import { LibraryTracksSkeleton } from "#/features/library/components/library-skeleton";
import { notifyUnsaved } from "#/features/library/notify-unsaved";
import { library, useLibrary } from "#/features/library/store";
import { cn } from "#/lib/utils";

type LibraryTab = "liked" | "history";

export const Route = createFileRoute("/library")({
	validateSearch: (raw: Record<string, unknown>): { tab?: LibraryTab } =>
		raw.tab === "history" ? { tab: "history" } : {},
	head: () => ({ meta: [{ title: "Library · Sound Shelf" }] }),
	component: LibraryPage,
});

function LibraryPage() {
	const { tab = "liked" } = Route.useSearch();
	const hydrated = useLibrary((state) => state.hydrated);
	const likedCount = useLibrary((state) => state.liked.length);
	const historyCount = useLibrary((state) => state.history.length);

	return (
		<div className="page pt-8 sm:pt-10">
			<header className="mb-6">
				<h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
					Your library
				</h1>
				<p className="mt-1 text-sm text-muted-foreground">
					Saved on this device only. Clearing your browser data removes it.
				</p>
			</header>

			<nav aria-label="Library sections" className="mb-6 flex gap-2">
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

			{!hydrated ? (
				<LibraryTracksSkeleton />
			) : tab === "liked" ? (
				<LikedTracks />
			) : (
				<RecentlyPlayed />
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
	return (
		<Link
			to="/library"
			search={tab === "liked" ? {} : { tab }}
			aria-current={active ? "page" : undefined}
			className={cn(
				"inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
				active &&
					"border-transparent bg-foreground text-background hover:bg-foreground hover:text-background",
			)}
		>
			<Icon className="size-4" /> {label}
			<span className="min-w-[1ch] tabular-nums opacity-70">{count}</span>
		</Link>
	);
}

function LikedTracks() {
	const liked = useLibrary((state) => state.liked);

	if (liked.length === 0) {
		return (
			<EmptyState
				icon={Heart}
				title="No liked tracks yet"
				description="Tap the heart on any track to keep it here."
				action={
					<Button asChild variant="outline" className="rounded-full">
						<Link to="/">Discover something</Link>
					</Button>
				}
			/>
		);
	}

	return (
		<section aria-label="Liked tracks">
			<div className="mb-3 flex justify-end">
				<PlayAllButton tracks={liked} context="Liked tracks" />
			</div>
			<TrackList tracks={liked} context="Liked tracks" />
		</section>
	);
}

function RecentlyPlayed() {
	const history = useLibrary((state) => state.history);
	const tracks = useMemo(() => history.map((entry) => entry.track), [history]);

	if (tracks.length === 0) {
		return (
			<EmptyState
				icon={History}
				title="Nothing played yet"
				description="Tracks you listen to will show up here."
			/>
		);
	}

	return (
		<section aria-label="Recently played">
			<div className="mb-3 flex items-center justify-end gap-2">
				<Button
					variant="ghost"
					className="rounded-full text-muted-foreground"
					onClick={() => {
						if (!library.clearHistory()) notifyUnsaved();
					}}
				>
					Clear history
				</Button>
				<PlayAllButton tracks={tracks} context="Recently played" />
			</div>
			<TrackList tracks={tracks} context="Recently played" />
		</section>
	);
}
