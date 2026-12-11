import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { setThemeMode, type ThemeMode, useTheme } from "#/features/theme/theme";

const OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
	{ value: "light", label: "Light", icon: Sun },
	{ value: "dark", label: "Dark", icon: Moon },
	{ value: "system", label: "System", icon: Monitor },
];

export function ThemeMenu() {
	const { mode } = useTheme();

	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					className="rounded-full sm:size-10 sm:border sm:border-input sm:bg-card/70"
					aria-label="Change theme"
				>
					{/* Picked by CSS: the prerendered shell cannot know the theme. */}
					<Sun className="hidden size-[1.15rem] dark:block" />
					<Moon className="size-[1.15rem] dark:hidden" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuRadioGroup
					value={mode}
					onValueChange={(value) => setThemeMode(value as ThemeMode)}
				>
					{OPTIONS.map(({ value, label, icon: OptionIcon }) => (
						<DropdownMenuRadioItem
							key={value}
							value={value}
							indicatorPosition="end"
						>
							<OptionIcon className="size-4" /> {label}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
