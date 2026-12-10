import { Check, Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import {
	type Audio,
	displayCreator,
	displayTitle,
	formatLicense,
} from "#/lib/openverse";
import { describeLicense } from "./license-badge";

export function attributionText(track: Audio) {
	if (track.attribution) return track.attribution;

	const license = formatLicense(track);
	const url = track.license_url ? ` (${track.license_url})` : "";

	return `"${displayTitle(track)}" by ${displayCreator(track)} is licensed under ${license}${url}.`;
}

export function CopyAttributionButton({
	track,
	className,
}: {
	track: Audio;
	className?: string;
}) {
	const [copied, setCopied] = useState(false);

	async function copy() {
		try {
			await navigator.clipboard.writeText(attributionText(track));
			setCopied(true);
			toast.success("Attribution copied", {
				description: "Paste it wherever you use this audio.",
			});
			setTimeout(() => setCopied(false), 2000);
		} catch {
			toast.error(
				"Couldn't copy. Select the attribution text and copy it manually.",
			);
		}
	}

	return (
		<Button
			type="button"
			variant="outline"
			className={className}
			onClick={copy}
		>
			{copied ? <Check /> : <Copy />}
			{copied ? "Copied" : "Copy attribution"}
		</Button>
	);
}

/** Explains what the license allows and gives a ready-to-paste credit line. */
export function LicensePanel({ track }: { track: Audio }) {
	return (
		<section
			aria-labelledby="license-heading"
			className="rounded-2xl border bg-card p-5"
		>
			<h2
				id="license-heading"
				className="text-xs font-bold tracking-[0.16em] text-muted-foreground uppercase"
			>
				License
			</h2>
			<p className="mt-2 text-xl font-semibold">{formatLicense(track)}</p>
			<p className="mt-1 text-sm text-muted-foreground">
				{describeLicense(track)}
			</p>

			<p className="mt-4 rounded-xl bg-muted p-3 text-sm leading-relaxed select-all">
				{attributionText(track)}
			</p>

			<div className="mt-4 flex flex-wrap gap-2">
				<CopyAttributionButton track={track} className="rounded-full" />
				{track.license_url && (
					<Button asChild variant="ghost" className="rounded-full">
						<a href={track.license_url} target="_blank" rel="noreferrer">
							Read license <ExternalLink />
						</a>
					</Button>
				)}
			</div>
		</section>
	);
}
