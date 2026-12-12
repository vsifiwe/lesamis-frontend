import { useState } from "react"

export function useFilters<T extends Record<string, string>>(defaults: T) {
  const [filters, setFilters] = useState(defaults)

  return {
    filters,
    active: Object.keys(defaults).some((name) => filters[name] !== defaults[name]),
    setFilter: (name: keyof T, value: string) => setFilters((prev) => ({ ...prev, [name]: value })),
    clearFilters: () => setFilters(defaults),
  }
}
