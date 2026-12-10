import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip";
import {
	type Audio,
	describeLicense,
	formatLicense,
	isPublicDomain,
} from "#/lib/openverse";
import { cn } from "#/lib/utils";

export function LicenseBadge({
	track,
	className,
}: {
	track: Pick<Audio, "license" | "license_version">;
	className?: string;
}) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<span
					className={cn(
						"inline-flex h-6 shrink-0 items-center rounded-full border px-2 text-[11px] font-semibold tracking-wide text-muted-foreground",
						isPublicDomain(track) && "border-primary/30 text-primary",
						className,
					)}
				>
					{formatLicense(track)}
				</span>
			</TooltipTrigger>
			<TooltipContent>{describeLicense(track)}</TooltipContent>
		</Tooltip>
	);
}
