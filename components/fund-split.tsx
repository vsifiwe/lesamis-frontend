import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formatAmount, formatRwf } from "@/lib/format"
import { cn } from "@/lib/utils"

export interface FundPart {
  label: string
  note?: React.ReactNode
  amount: number
  color: "cash" | "loans" | "investments"
}

const FILL = {
  cash: "bg-fund-cash",
  loans: "bg-fund-loans",
  investments: "bg-fund-investments",
}

function share(amount: number, total: number) {
  const percent = total > 0 ? (amount / total) * 100 : 0
  return percent > 0 && percent < 1 ? "<1%" : `${Math.round(percent)}%`
}

// Where the group's money is: one bar for the split, then the ledger lines that
// add up to it.
export function FundSplit({ title, parts }: { title: string; parts: FundPart[] }) {
  const total = parts.reduce((sum, part) => sum + part.amount, 0)
  const drawn = parts.filter((part) => part.amount > 0)

  return (
    <section className="border bg-card p-5 text-card-foreground sm:p-6">
      <h2 className="text-base font-medium">{title}</h2>

      {drawn.length > 0 && (
        <div className="mt-5 flex h-7 gap-0.5">
          {drawn.map((part) => (
            <Tooltip key={part.label}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={`${part.label}: ${formatRwf(part.amount)}, ${share(part.amount, total)}`}
                  className={cn(
                    "min-w-1 basis-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    FILL[part.color]
                  )}
                  style={{ flexGrow: part.amount }}
                />
              </TooltipTrigger>
              <TooltipContent>
                {part.label}: {formatRwf(part.amount)}, {share(part.amount, total)}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      )}

      <dl className="mt-4">
        {parts.map((part) => (
          <div
            key={part.label}
            className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 border-b py-3 sm:grid-cols-[1fr_4rem_12rem]"
          >
            <dt className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
              <span aria-hidden="true" className={cn("size-3 shrink-0", FILL[part.color])} />
              {part.label}
              {part.note}
            </dt>
            <dd className="hidden text-right text-sm text-muted-foreground tabular-nums sm:block">
              {share(part.amount, total)}
            </dd>
            <dd className="text-right text-base font-medium tabular-nums">{formatAmount(part.amount)}</dd>
          </div>
        ))}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 pt-5">
          <dt className="text-sm font-medium">Total</dt>
          <dd className="total-rule ml-auto py-1.5 text-3xl font-medium tracking-tight tabular-nums sm:text-5xl">
            {formatRwf(total)}
          </dd>
        </div>
      </dl>
    </section>
  )
}
