import { cn } from "@/lib/utils"

export function LedgerList({
  title,
  rows,
  total,
}: {
  title: string
  rows: { label: string; value: string }[]
  total?: { label: string; value: string }
}) {
  return (
    <section>
      <h2 className="border-b border-foreground/30 pb-2 text-base font-medium">{title}</h2>
      <dl className="text-sm">
        {rows.map(({ label, value }, i) => (
          <div
            key={label}
            className={cn(
              "flex items-baseline justify-between gap-4 py-2.5",
              !(total && i === rows.length - 1) && "border-b"
            )}
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
        {total && (
          <div className="flex items-baseline justify-between gap-4 pt-1">
            <dt className="font-medium">{total.label}</dt>
            <dd className="total-rule py-1 font-medium tabular-nums">{total.value}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}
