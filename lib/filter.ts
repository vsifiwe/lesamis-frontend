export interface FilterOption {
  value: string
  label: string
}

export const NO_DATE = "none"

function normalize(text: string) {
  // Drop accents, so "noel" finds "Noël".
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
}

// Every word has to appear somewhere in the fields, in any order.
export function matchesSearch(query: string, ...fields: (string | null | undefined)[]) {
  const text = normalize(fields.filter(Boolean).join(" "))
  return normalize(query).split(/\s+/).every((word) => text.includes(word))
}

export function matchesYear(year: string, date: string | null | undefined) {
  return !year || (date ? date.slice(0, 4) : NO_DATE) === year
}

// Offer only the choices that are in the list.
export function optionsFrom(values: string[], label: (value: string) => string): FilterOption[] {
  return [...new Set(values)]
    .map((value) => ({ value, label: label(value) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
}

export function yearOptions(dates: (string | null | undefined)[]): FilterOption[] {
  const years = [...new Set(dates.map((date) => (date ? date.slice(0, 4) : NO_DATE)))]
  return years
    .sort((a, b) => (a === NO_DATE ? 1 : b === NO_DATE ? -1 : b.localeCompare(a)))
    .map((year) => ({ value: year, label: year === NO_DATE ? "No date" : year }))
}
