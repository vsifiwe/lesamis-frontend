// One format for every amount and date in the app. Francs have no cents, so
// amounts are whole numbers unless the exact value matters.

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })
const exact = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 })

export function formatAmount(n: number | string) {
  return whole.format(Number(n))
}

export function formatExactAmount(n: number | string) {
  return exact.format(Number(n))
}

export function formatRwf(n: number | string) {
  return `${formatAmount(n)} RWF`
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return "—"
  // A bare date is a calendar day, so read it in local time, not as UTC midnight.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso)
  return date.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })
}
