import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import {
	createFileRoute,
	Link,
	notFound,
	useCanGoBack,
	useRouter,
} from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { ErrorState } from "#/components/feedback/error-state";
import { NotFound } from "#/components/feedback/not-found";
import { Artwork } from "#/components/media/artwork";
import { FadeIn, useArrivedAfterWait } from "#/components/motion/fade-in";
import { Button } from "#/components/ui/button";
import { LicenseBadge } from "#/features/audio/components/license-badge";
import { LicensePanel } from "#/features/audio/components/license-panel";
import { TagList } from "#/features/audio/components/tag-list";
import {
	TrackList,
	TrackListSkeleton,
} from "#/features/audio/components/track-list";
import { TrackWaveform } from "#/features/audio/components/track-waveform";
import { useHeroTarget } from "#/features/audio/hero-transition";
import { audioQueries } from "#/features/audio/queries";
import { trackPageHead } from "#/features/audio/seo";
import { LikeButton } from "#/features/library/components/like-button";
import { PlayButton } from "#/features/player/components/play-button";
import { trackEvent, trackParams } from "#/lib/analytics";
import {
	type Audio,
	displayCreator,
	displaySource,
	displayTitle,
	formatDurationMs,
	isOpenverseError,
	isSensitive,
} from "#/lib/openverse";

export const Route = createFileRoute("/audio/$id")({
	loader: async ({ context: { queryClient }, params: { id } }) => {
		try {
			// Cache-first: lists seed track details, so this is usually instant.
			const track = await queryClient.query({
				...audioQueries.detail(id),
				staleTime: "static",
			});

			return { track };
		} catch (error) {
			if (isOpenverseError(error) && error.isNotFound) throw notFound();

			throw error;
		}
	},
	head: ({ match }) => trackPageHead(match),
	notFoundComponent: () => <NotFound title="Track not found" />,
	component: TrackPage,
});

function BackButton() {
	const router = useRouter();
	const canGoBack = useCanGoBack();

	if (!canGoBack) {
		return (
			<Button
				asChild
				variant="ghost"
				size="sm"
				className="-ml-2 rounded-full text-muted-foreground"
			>
				<Link to="/">
					<ArrowLeft /> Discover
				</Link>
			</Button>
		);
	}

	return (
		<Button
			variant="ghost"
			size="sm"
			className="-ml-2 rounded-full text-muted-foreground"
			onClick={() => router.history.back()}
		>
			<ArrowLeft /> Back
		</Button>
	);
}

/**
 * The head is built from the loader's copy of the track. When the detail
 * query replaces it (a background refetch of an old cached copy, or the
 * player renewing an expired media URL), reload this route so the license,
 * robots policy and media in the head follow. The loader reads the new copy
 * from the cache, so this costs no request, and it runs once per copy.
 */
function useHeadFollowsTrack(track: Audio) {
	const router = useRouter();
	const loaded = Route.useLoaderData({ select: (data) => data.track });
	const reloadedFor = useRef<Audio | null>(null);

	useEffect(() => {
		if (loaded === track || reloadedFor.current === track) return;

		reloadedFor.current = track;
		void router.invalidate({ filter: (match) => match.routeId === Route.id });
	}, [router, loaded, track]);
}

function TrackPage() {
	const { id } = Route.useParams();
	const { data: track } = useSuspenseQuery(audioQueries.detail(id));
	const related = useQuery(audioQueries.related(id));
	useHeadFollowsTrack(track);

	// Playing from the track page continues into related tracks.
	const queue = useMemo(
		() => [
			track,
			...(related.data ?? []).filter((item) => item.id !== track.id),
		],
		[track, related.data],
	);
	const context = `Track · ${displayTitle(track)}`;
	const hero = useRef<HTMLElement>(null);
	useHeroTarget(hero, track.id);

	return (
		<div className="ambient-glow">
			<div className="page pt-6">
				<BackButton />

				<section
					ref={hero}
					className="mt-4 grid items-end gap-6 sm:grid-cols-[minmax(0,220px)_1fr] md:grid-cols-[minmax(0,260px)_1fr] md:gap-10"
				>
					<Artwork
						data-hero="art"
						loading="eager"
						track={track}
						className="w-full max-w-60 rounded-2xl shadow-2xl ring-1 ring-border sm:max-w-none"
						iconClassName="size-1/3"
					/>
					<TrackHeader track={track} queue={queue} context={context} />
				</section>

				<TrackWaveform
					track={track}
					queue={queue}
					context={context}
					className="mt-10"
				/>

				<div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
					<section aria-labelledby="related-heading" className="min-w-0">
						<h2
							id="related-heading"
							className="mb-3 font-display text-2xl font-semibold tracking-tight"
						>
							You might also like
						</h2>
						<RelatedTracks track={track} />
					</section>

					<aside className="flex flex-col gap-6">
						<LicensePanel track={track} />
						{!!track.tags?.length && (
							<section aria-labelledby="tags-heading">
								<h2
									id="tags-heading"
									className="mb-3 text-xs font-bold tracking-[0.16em] text-muted-foreground uppercase"
								>
									Tags
								</h2>
								<TagList track={track} />
							</section>
						)}
					</aside>
				</div>
			</div>
		</div>
	);
}

function TrackHeader({
	track,
	queue,
	context,
}: {
	track: Audio;
	queue: Audio[];
	context: string;
}) {
	const kicker = [
		displaySource(track.source),
		...(track.genres?.slice(0, 2) ?? []),
	].join(" · ");

	return (
		<div className="min-w-0">
			<p className="text-xs font-bold tracking-[0.16em] text-primary uppercase">
				{kicker}
			</p>
			<h1
				data-hero="title"
				className="mt-2 w-fit max-w-full font-display text-3xl leading-tight font-semibold tracking-tight text-balance break-words sm:text-5xl"
			>
				{displayTitle(track)}
			</h1>

			<p className="mt-3 text-muted-foreground">
				by{" "}
				{track.creator_url ? (
					<a
						href={track.creator_url}
						target="_blank"
						rel="noreferrer"
						data-hero="creator"
						className="inline-block font-semibold text-foreground underline-offset-2 hover:underline"
					>
						{displayCreator(track)}
					</a>
				) : (
					<span
						data-hero="creator"
						className="inline-block font-semibold text-foreground"
					>
						{displayCreator(track)}
					</span>
				)}
				{track.audio_set?.title && (
					<>
						{" "}
						· from{" "}
						<span className="text-foreground">{track.audio_set.title}</span>
					</>
				)}
			</p>

			<div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
				<span className="tabular-nums">{formatDurationMs(track.duration)}</span>
				{track.filetype && <span className="uppercase">{track.filetype}</span>}
				<LicenseBadge track={track} />
			</div>

			{isSensitive(track) && (
				<p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
					<TriangleAlert className="size-3.5" /> Openverse marks this track as
					sensitive content
				</p>
			)}

			<div className="mt-6 flex flex-wrap items-center gap-2">
				<PlayButton
					track={track}
					queue={queue}
					index={0}
					context={context}
					withLabel
				/>
				<LikeButton track={track} size="icon-lg" className="border" />
				{track.foreign_landing_url && (
					<Button asChild variant="ghost" className="rounded-full">
						<a
							href={track.foreign_landing_url}
							target="_blank"
							rel="noreferrer"
							onClick={(event) =>
								trackEvent("download_click", {
									...trackParams(track),
									link_domain: event.currentTarget.hostname,
								})
							}
						>
							Download at {displaySource(track.source)} <ExternalLink />
						</a>
					</Button>
				)}
			</div>

			{!track.url && (
				<p className="mt-3 text-sm text-destructive">
					This track has no playable file on Openverse. Try it at the source.
				</p>
			)}
		</div>
	);
}

function RelatedTracks({ track }: { track: Audio }) {
	const query = useQuery(audioQueries.related(track.id));
	const reveal = useArrivedAfterWait(query.isPending);

	if (query.isPending) return <TrackListSkeleton rows={10} />;
	if (query.isError)
		return (
			<ErrorState
				error={query.error}
				onRetry={() => query.refetch()}
				className="py-10"
			/>
		);

	const tracks = query.data.filter((item) => item.id !== track.id);
	if (tracks.length === 0)
		return (
			<p className="text-sm text-muted-foreground">No related tracks found.</p>
		);

	return (
		<FadeIn enabled={reveal}>
			<TrackList tracks={tracks} context={`Related · ${displayTitle(track)}`} />
		</FadeIn>
	);
}
