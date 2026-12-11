import { createLink, useHydrated, useLocation } from "@tanstack/react-router";
import { Compass, Library, Sparkles } from "lucide-react";
import type { ComponentProps } from "react";
import { SearchBox } from "#/features/search/components/search-box";
import { cn } from "#/lib/utils";
import { LogoMark, LogoWordmark } from "./logo";
import { ThemeMenu } from "./theme-menu";

/** Delay route-specific attributes so all deep links hydrate the same shell. */
function StaticAnchor({
	"data-status": _status,
	"aria-current": _current,
	...props
}: ComponentProps<"a"> & { "data-status"?: string }) {
	const hydrated = useHydrated();
	return (
		<a
			{...props}
			data-status={hydrated ? _status : undefined}
			aria-current={hydrated ? _current : undefined}
		/>
	);
}

export const ShellLink = createLink(StaticAnchor);

const navItems = [
	{ to: "/", label: "Discover", icon: Compass },
	{ to: "/library", label: "Library", icon: Library },
] as const;

export function AppHeader() {
	const hydrated = useHydrated();
	const home = useLocation({ select: (location) => location.pathname === "/" });
	const withSearch = hydrated && !home;

	return (
		<header className="site-header sticky top-0 z-30 border-b bg-header backdrop-blur-xl">
			<div className="page flex h-16 items-center gap-1 sm:h-[4.75rem] sm:gap-3 md:gap-4">
				<ShellLink
					to="/"
					activeProps={{}}
					className="group/logo mr-auto flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-lg text-base focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none min-[22rem]:text-xl md:gap-2 md:text-2xl"
					aria-label="Sound Shelf home"
				>
					<LogoMark className="size-8" />
					<LogoWordmark className={withSearch ? "max-lg:hidden" : undefined} />
				</ShellLink>
				{withSearch && (
					<SearchBox
						global
						className="mx-1 min-w-0 flex-1 sm:mx-3 lg:max-w-md"
					/>
				)}

				<nav
					aria-label="Main"
					className={cn(
						"flex h-full items-center gap-0.5 sm:gap-6",
						!withSearch && "sm:mr-auto",
					)}
				>
					{navItems.map(({ to, label, icon: Icon }) => (
						<ShellLink
							key={to}
							to={to}
							activeOptions={{ exact: true, includeSearch: false }}
							activeProps={{}}
							aria-label={label}
							title={label}
							className="main-link relative flex h-full items-center justify-center gap-2 px-2.5 text-[0.95rem] font-semibold text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-primary focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring sm:px-1"
						>
							<Icon className="size-[1.2rem]" />
							<span
								className={cn("hidden", withSearch ? "lg:inline" : "sm:inline")}
							>
								{label}
							</span>
						</ShellLink>
					))}
				</nav>
				<ShellLink
					to="/ai"
					activeProps={{}}
					aria-label="Use with AI"
					title="Use with AI"
					className={cn(
						"main-link flex h-10 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring max-sm:w-9 sm:border sm:border-input sm:bg-card/70 sm:px-4",
						withSearch && "max-md:hidden",
					)}
				>
					<Sparkles className="size-[1.1rem] text-primary" />
					<span className="hidden sm:inline">Use with AI</span>
				</ShellLink>
				<ThemeMenu />
			</div>
		</header>
	);
}
