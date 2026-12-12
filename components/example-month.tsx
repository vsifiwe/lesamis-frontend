import { formatAmount } from "@/lib/format"
import { cn } from "@/lib/utils"

// Made-up member, real rules: 10,000 per share each month, 2,000 for the social
// fund, 3,000 for Social+, and a 300,000 loan over 6 months at 4%.
const entries = [
  { label: "Capital", note: "3 shares at 10,000", amount: 30_000 },
  { label: "Social fund", note: "Same for every member", amount: 2_000 },
  { label: "Social+", note: "Same for every member", amount: 3_000 },
  { label: "Loan repayment", note: "Month 3 of 6", amount: 52_000 },
]

const total = entries.reduce((sum, entry) => sum + entry.amount, 0)

export function ExampleMonth({ className }: { className?: string }) {
  return (
    <figure className={cn("border bg-card", className)}>
      <div className="flex items-baseline justify-between gap-4 border-b px-5 py-4 sm:px-6">
        <p className="text-base font-medium">Aline M.</p>
        <p className="text-sm text-muted-foreground">November</p>
      </div>

      <dl className="px-5 sm:px-6">
        {entries.map((entry, i) => (
          <div
            key={entry.label}
            className="ledger-entry flex items-baseline justify-between gap-4 border-b py-3.5"
            style={{ animationDelay: `${150 + i * 60}ms` }}
          >
            <dt>
              <span className="block text-base">{entry.label}</span>
              <span className="block text-sm text-muted-foreground">{entry.note}</span>
            </dt>
            <dd className="text-base tabular-nums">{formatAmount(entry.amount)}</dd>
          </div>
        ))}
        <div
          className="ledger-entry flex items-baseline justify-between gap-4 pt-5 pb-6"
          style={{ animationDelay: `${150 + entries.length * 60}ms` }}
        >
          <dt className="text-base font-medium">Paid this month</dt>
          <dd className="total-rule py-1.5 text-2xl font-medium tabular-nums sm:text-3xl">
            {formatAmount(total)} RWF
          </dd>
        </div>
      </dl>

      <figcaption className="flex items-baseline justify-between gap-4 border-t bg-muted px-5 py-3 text-sm text-muted-foreground sm:px-6">
        <span>Still to repay on the loan: {formatAmount(156_000)}</span>
        <span>Example</span>
      </figcaption>
    </figure>
  )
}
