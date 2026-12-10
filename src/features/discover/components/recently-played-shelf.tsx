import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "#/components/ui/button";
import { Shelf } from "#/features/audio/components/shelf";
import { libraryStore, useLibrary } from "#/features/library/store";
import type { Audio } from "#/lib/openverse";
import { RECENTLY_PLAYED_SHELF } from "../content";

const MAX_TRACKS = 12;

function snapshotHistory() {
	return libraryStore
		.get()
		.history.slice(0, MAX_TRACKS)
		.map((entry) => entry.track);
}

/**
 * Comes from local history, so it costs no API requests. The list is frozen
 * once per visit: playing something here must not reshuffle or insert the
 * shelf under the user's cursor. It refreshes the next time the page mounts.
 */
export function RecentlyPlayedShelf() {
	const hydrated = useLibrary((state) => state.hydrated);
	const [frozen, setFrozen] = useState<Audio[] | null>(() =>
		hydrated ? snapshotHistory() : null,
	);

	// First visit after a reload: take the snapshot once storage is read.
	if (hydrated && frozen === null) setFrozen(snapshotHistory());

	if (!frozen || frozen.length === 0) return null;

	return (
		<Shelf
			title={RECENTLY_PLAYED_SHELF.title}
			description={RECENTLY_PLAYED_SHELF.description}
			tracks={frozen}
			context="Recently played"
			actions={
				<Button asChild variant="ghost" size="sm" className="rounded-full">
					<Link to="/library" search={{ tab: "history" }}>
						See all
					</Link>
				</Button>
			}
		/>
	);
}
