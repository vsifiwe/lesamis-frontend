import { SearchIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import type { FilterOption } from "@/lib/filter"
import { cn } from "@/lib/utils"

const control = "h-9 w-full min-w-0 border border-input bg-input/30 px-3 text-sm sm:w-auto"

export function FilterBar({
  children,
  summary,
  active,
  onClear,
}: {
  children: React.ReactNode
  summary?: string
  active: boolean
  onClear: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="grid w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto sm:flex-wrap">
        {children}
      </div>
      <div
        className={cn(
          "flex min-h-8 items-center gap-2 text-sm text-muted-foreground sm:ml-auto",
          !summary && !active && "hidden"
        )}
      >
        {summary && (
          <span aria-live="polite" className="tabular-nums">
            {summary}
          </span>
        )}
        {active && (
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            Clear filters
          </Button>
        )}
      </div>
    </div>
  )
}

export function SearchFilter({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <InputGroup className="col-span-2 sm:w-64">
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </InputGroup>
  )
}

export function SelectFilter({
  label,
  all,
  options,
  value,
  onChange,
  className,
}: {
  label: string
  all: string
  options: FilterOption[]
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  // One choice filters nothing, so leave it out.
  if (options.length < 2 && !value) return null

  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(control, "sm:max-w-56", className)}
    >
      <option value="">{all}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

export function DateFilter({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: string
  min?: string
  max?: string
  onChange: (value: string) => void
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-2 sm:text-sm">
      {label}
      <input
        type="date"
        value={value}
        min={min || undefined}
        max={max || undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(control, "text-foreground")}
      />
    </label>
  )
}

export function NoMatches({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center rounded-lg border border-dashed py-16 text-sm text-muted-foreground">
      {children}
    </div>
  )
}
