import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
	type AudioSearch,
	CATEGORY_OPTIONS,
	countActiveFilters,
	LENGTH_OPTIONS,
	LICENSE_TYPE_OPTIONS,
	type LicenseType,
	labelFor,
	type Option,
	parseLicenseTypes,
	SOURCE_OPTIONS,
	serializeLicenseTypes,
} from "#/lib/openverse";
import { cn } from "#/lib/utils";

type FilterPatch = Partial<Omit<AudioSearch, "q">>;

interface SearchFiltersProps {
	search: AudioSearch;
	onChange: (patch: FilterPatch) => void;
	onClear: () => void;
}

function FilterTrigger({
	label,
	value,
	active,
}: {
	label: string;
	value?: string;
	active: boolean;
}) {
	return (
		<DropdownMenuTrigger asChild>
			<Button
				variant="outline"
				size="sm"
				className={cn(
					"rounded-full bg-transparent font-medium data-[state=open]:bg-accent max-sm:gap-1 max-sm:text-[13px] max-sm:has-[>svg]:px-2",
					active &&
						"border-primary/50 bg-primary/10 text-foreground hover:bg-primary/15 dark:bg-primary/10",
				)}
			>
				{active && <Check className="size-3.5 text-primary" />}
				{value ?? label}
				<ChevronDown className="size-3.5 opacity-60" />
			</Button>
		</DropdownMenuTrigger>
	);
}

function SingleSelectFilter<T extends string>({
	label,
	options,
	value,
	onSelect,
}: {
	label: string;
	options: readonly Option<T>[];
	value: T | undefined;
	onSelect: (value: T | undefined) => void;
}) {
	return (
		<DropdownMenu modal={false}>
			<FilterTrigger
				label={label}
				value={labelFor(options, value)}
				active={!!value}
			/>

			<DropdownMenuContent align="start" className="min-w-60">
				<DropdownMenuLabel>{label}</DropdownMenuLabel>
				<DropdownMenuRadioGroup
					value={value ?? ""}
					onValueChange={(next) =>
						onSelect((next || undefined) as T | undefined)
					}
				>
					<DropdownMenuRadioItem value="">Any</DropdownMenuRadioItem>
					{options.map((option) => (
						<DropdownMenuRadioItem key={option.value} value={option.value}>
							<span className="flex flex-col">
								{option.label}
								{option.description && (
									<span className="text-xs text-muted-foreground">
										{option.description}
									</span>
								)}
							</span>
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function UsageFilter({
	value,
	onChange,
}: {
	value: string | undefined;
	onChange: (value?: string) => void;
}) {
	const selected = parseLicenseTypes(value);
	const summary =
		selected.length === 0
			? undefined
			: selected
					.map((type) => labelFor(LICENSE_TYPE_OPTIONS, type))
					.join(" + ");

	function toggle(type: LicenseType, checked: boolean) {
		const next = checked
			? [...selected, type]
			: selected.filter((item) => item !== type);
		onChange(serializeLicenseTypes(next));
	}

	return (
		<DropdownMenu modal={false}>
			<FilterTrigger
				label="Usage"
				value={summary}
				active={selected.length > 0}
			/>

			<DropdownMenuContent align="start" className="min-w-64">
				<DropdownMenuLabel>Only show audio I can…</DropdownMenuLabel>
				{LICENSE_TYPE_OPTIONS.map((option) => (
					<DropdownMenuCheckboxItem
						key={option.value}
						checked={selected.includes(option.value)}
						onCheckedChange={(checked) =>
							toggle(option.value, checked === true)
						}
						onSelect={(event) => event.preventDefault()}
					>
						{option.value === "commercial"
							? "Use commercially"
							: "Modify, remix or adapt"}
					</DropdownMenuCheckboxItem>
				))}
				{selected.length > 0 && (
					<>
						<DropdownMenuSeparator />
						<DropdownMenuItem onSelect={() => onChange(undefined)}>
							Clear usage filter
						</DropdownMenuItem>
					</>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export function SearchFilters({
	search,
	onChange,
	onClear,
}: SearchFiltersProps) {
	const activeCount = countActiveFilters(search);

	return (
		<fieldset className="flex flex-wrap items-center gap-1.5 sm:gap-2">
			<legend className="sr-only">Filters</legend>
			<SingleSelectFilter
				label="Source"
				options={SOURCE_OPTIONS}
				value={search.source}
				onSelect={(source) => onChange({ source })}
			/>
			<SingleSelectFilter
				label="Type"
				options={CATEGORY_OPTIONS}
				value={search.category}
				onSelect={(category) => onChange({ category })}
			/>
			<SingleSelectFilter
				label="Duration"
				options={LENGTH_OPTIONS}
				value={search.length}
				onSelect={(length) => onChange({ length })}
			/>
			<UsageFilter
				value={search.license_type}
				onChange={(license_type) => onChange({ license_type })}
			/>

			{activeCount > 0 && (
				<Button
					variant="ghost"
					size="sm"
					className="rounded-full text-muted-foreground"
					onClick={onClear}
				>
					<X /> Clear {activeCount > 1 ? "all" : "filter"}
				</Button>
			)}
		</fieldset>
	);
}
