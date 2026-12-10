import * as m from "motion/react-m";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ease, transition } from "#/lib/motion";
import { useMotionPolicy } from "#/lib/motion-policy";
import { cn } from "#/lib/utils";

interface WaveformBarsProps {
	/** Amplitudes in 0..1; `null` renders a neutral placeholder shape. */
	points: number[] | null;
	/** Played fraction (0..1), drawn in the accent colour. */
	progress: number;
	/** Seeds the placeholder shape so it stays stable for a given track. */
	seed: string;
	barWidth?: number;
	gap?: number;
	className?: string;
}

function placeholderPoints(seed: string, count: number) {
	let state = 0;
	for (let i = 0; i < seed.length; i++)
		state = (state * 31 + seed.charCodeAt(i)) >>> 0;

	return Array.from({ length: count }, (_, index) => {
		state = (state * 1664525 + 1013904223) >>> 0;
		const noise = state / 2 ** 32;
		const envelope = 0.55 + 0.35 * Math.sin((index / count) * Math.PI);

		return 0.15 + noise * 0.25 * envelope;
	});
}

/** Reduces `points` to `count` bars, keeping each bucket's peak. */
function downsample(points: number[], count: number) {
	if (points.length === 0) return [];

	const bucket = points.length / count;

	return Array.from({ length: count }, (_, index) => {
		const start = Math.floor(index * bucket);
		const end = Math.max(start + 1, Math.floor((index + 1) * bucket));
		let peak = 0;
		for (let i = start; i < end && i < points.length; i++)
			peak = Math.max(peak, points[i]);

		return peak;
	});
}

function buildPath(
	bars: number[],
	height: number,
	barWidth: number,
	gap: number,
) {
	const minHeight = Math.max(2, height * 0.06);

	return bars
		.map((value, index) => {
			const barHeight = Math.max(minHeight, Math.min(1, value) * height);
			const x = index * (barWidth + gap);
			const y = (height - barHeight) / 2;

			return `M${x} ${y}h${barWidth}v${barHeight}h${-barWidth}z`;
		})
		.join("");
}

/**
 * Pure SVG waveform. Bars are memoised; only the progress clip changes while
 * audio plays, so re-rendering every frame stays cheap.
 */
export function WaveformBars({
	points,
	progress,
	seed,
	barWidth = 3,
	gap = 2,
	className,
}: WaveformBarsProps) {
	const container = useRef<HTMLDivElement>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });
	const clipId = `wave-${useId().replace(/:/g, "")}`;

	useLayoutEffect(() => {
		const element = container.current;
		if (!element) return;

		const observer = new ResizeObserver(([entry]) => {
			const { width, height } = entry.contentRect;
			setSize({ width: Math.round(width), height: Math.round(height) });
		});

		observer.observe(element);

		return () => observer.disconnect();
	}, []);

	const count = Math.max(1, Math.floor((size.width + gap) / (barWidth + gap)));

	const path = useMemo(() => {
		if (!size.width || !size.height) return "";

		const bars = points?.length
			? downsample(points, count)
			: placeholderPoints(seed, count);

		return buildPath(bars, size.height, barWidth, gap);
	}, [points, seed, count, size.width, size.height, barWidth, gap]);

	const clamped = Math.min(1, Math.max(0, progress));
	const hasData = !!points?.length;
	// Real data replacing the placeholder grows out from the centre line.
	// Data that was already cached shows at once.
	const [startedEmpty] = useState(!hasData);
	const { ready, reduced } = useMotionPolicy();

	return (
		<div ref={container} className={cn("relative h-16 w-full", className)}>
			{path && (
				<svg
					width={size.width}
					height={size.height}
					viewBox={`0 0 ${size.width} ${size.height}`}
					className="absolute inset-0"
					aria-hidden="true"
				>
					<defs>
						<clipPath id={clipId}>
							<rect
								x="0"
								y="0"
								width={clamped * size.width}
								height={size.height}
							/>
						</clipPath>
					</defs>
					<m.g
						key={hasData ? "data" : "placeholder"}
						initial={
							ready && hasData && startedEmpty
								? { scaleY: 0.3, opacity: 0.4 }
								: false
						}
						animate={{ scaleY: 1, opacity: 1 }}
						transition={
							reduced
								? transition.reducedFade
								: { duration: 0.36, ease: ease.out }
						}
						style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
					>
						<path
							d={path}
							className={cn(
								"fill-muted-foreground/35",
								!hasData && "fill-muted-foreground/20",
							)}
						/>
						<path
							d={path}
							clipPath={`url(#${clipId})`}
							className="fill-primary"
						/>
					</m.g>
				</svg>
			)}
		</div>
	);
}
