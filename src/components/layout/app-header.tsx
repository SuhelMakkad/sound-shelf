import {
	ClientOnly,
	createLink,
	Link,
	type LinkProps,
} from "@tanstack/react-router";
import { Bot, Compass, Library, type LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { SearchBox } from "#/features/search/components/search-box";
import { cn } from "#/lib/utils";
import { LogoMark, LogoWordmark } from "./logo";
import { ThemeMenu } from "./theme-menu";

const NAV_ITEMS: {
	to: LinkProps["to"];
	label: string;
	icon: LucideIcon;
	exact?: boolean;
	className?: string;
}[] = [
	{ to: "/", label: "Discover", icon: Compass, exact: true },
	{ to: "/library", label: "Library", icon: Library },
	// Phones keep the room for search; the footer links here too.
	{ to: "/ai", label: "Use with AI", icon: Bot, className: "max-sm:hidden" },
];

const NAV_LINK_CLASS =
	"inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none data-[status=active]:bg-accent data-[status=active]:text-foreground";

function NavLinks() {
	return NAV_ITEMS.map(({ to, label, icon: Icon, exact, className }) => (
		<Link
			key={label}
			to={to}
			activeOptions={{ exact, includeSearch: false }}
			aria-label={label}
			className={cn(NAV_LINK_CLASS, className)}
		>
			<Icon className="size-4" />
			<span className="hidden md:inline">{label}</span>
		</Link>
	));
}

/**
 * The SPA shell is prerendered at "/", and React does not patch mismatched
 * attributes while hydrating, so active states must only render on the
 * client. This placeholder matches the shell exactly.
 */
function NavLinksPlaceholder() {
	return NAV_ITEMS.map(({ to, label, icon: Icon, className }) => (
		<a
			key={label}
			href={String(to)}
			aria-label={label}
			className={cn(NAV_LINK_CLASS, className)}
		>
			<Icon className="size-4" />
			<span className="hidden md:inline">{label}</span>
		</a>
	));
}

/**
 * The logo renders in the prerendered shell too, so like the nav it must not
 * carry location-dependent attributes. This anchor drops the router's
 * active markers; `activeProps={{}}` drops its "active" class.
 */
function StaticAnchor({
	"data-status": _status,
	"aria-current": _current,
	...props
}: ComponentProps<"a"> & { "data-status"?: string }) {
	return <a {...props} />;
}

/** A router link without active markers, safe in the prerendered shell. */
export const ShellLink = createLink(StaticAnchor);

export function AppHeader() {
	return (
		<header className="sticky top-0 z-30 border-b bg-header backdrop-blur-xl">
			<div className="page flex h-16 items-center gap-2 sm:gap-4">
				<ShellLink
					to="/"
					activeProps={{}}
					className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
					aria-label="Sound Shelf home"
				>
					<LogoMark />
					<LogoWordmark className="hidden sm:inline" />
				</ShellLink>

				<SearchBox global className="min-w-0 flex-1 md:max-w-md" />

				<nav aria-label="Main" className="ml-auto flex items-center gap-1">
					<ClientOnly fallback={<NavLinksPlaceholder />}>
						<NavLinks />
					</ClientOnly>
				</nav>

				<ThemeMenu />
			</div>
		</header>
	);
}
