import { useState } from "react"

// Remembered while the app is open, so going back to a list keeps its filters.
const saved = new Map<string, Record<string, string>>()

export function clearSavedFilters() {
  saved.clear()
}

export function useFilters<T extends Record<string, string>>(list: string, empty: T) {
  const [filters, setFilters] = useState<T>(() => ({ ...empty, ...saved.get(list) }))

  function update(next: T) {
    saved.set(list, next)
    setFilters(next)
  }

  return {
    filters,
    active: Object.values(filters).some(Boolean),
    setFilter: (name: keyof T, value: string) => update({ ...filters, [name]: value }),
    clearFilters: () => update(empty),
  }
}
