"use client"

import { useEffect, useState } from "react"
import { MoreHorizontalIcon } from "lucide-react"
import { toast } from "sonner"
import { FilterBar, NoMatches, SearchFilter, SelectFilter } from "@/components/list-filters"
import { useFilters } from "@/hooks/use-filters"
import { api, ApiError } from "@/lib/api"
import { matchesSearch, optionsFrom } from "@/lib/filter"
import { formatAmount, formatDate } from "@/lib/format"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface Penalty {
  id: string
  member_number: string
  member_name: string
  cycle: string
  penalty_type: string
  amount: string
  reason: string
  auto_generated: boolean
  receipt: string | null
  waived: boolean
  waived_at: string | null
  created_at: string
}

function penaltyTypeLabel(type: string) {
  switch (type) {
    case "late_penalty":       return "Late"
    case "extra_late_penalty": return "Extra late"
    case "manual":             return "Manual"
    default:                   return type
  }
}

export default function AdminPenaltiesPage() {
  const [penalties, setPenalties]       = useState<Penalty[]>([])
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState<string | null>(null)
  const [waiveTarget, setWaiveTarget]   = useState<Penalty | null>(null)
  const [waiving, setWaiving]           = useState(false)

  useEffect(() => {
    api
      .get<Penalty[]>("/api/v1/penalties/")
      .then(setPenalties)
      .catch((err) => {
        const msg =
          err instanceof ApiError
            ? `Failed to load penalties (${err.status})`
            : "Could not reach the server."
        setError(msg)
      })
      .finally(() => setLoading(false))
  }, [])

  async function handleWaive() {
    if (!waiveTarget) return
    setWaiving(true)
    try {
      const updated = await api.patch<Penalty>(`/api/v1/penalties/${waiveTarget.id}/waive/`)
      setPenalties((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      toast.success(`Penalty of ${formatAmount(waiveTarget.amount)} waived.`)
      setWaiveTarget(null)
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as { detail?: string } | null
        toast.error(data?.detail ?? `Failed to waive penalty (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setWaiving(false)
    }
  }

  const { filters, active, setFilter, clearFilters } = useFilters("penalties", {
    search: "",
    type: "",
    cycle: "",
  })
  const shown = penalties.filter(
    (p) =>
      matchesSearch(filters.search, p.member_name, p.member_number, p.reason) &&
      (!filters.type || p.penalty_type === filters.type) &&
      (!filters.cycle || p.cycle === filters.cycle)
  )
  const outstanding = shown.filter((p) => !p.waived)
  const waived      = shown.filter((p) => p.waived)

  return (
    <>
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Penalties</h1>
        <p className="mt-1 text-sm text-muted-foreground">View and manage penalties issued to members.</p>
      </div>

      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-md" />
          ))}
        </div>
      )}

      {error && (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-20 text-sm text-destructive">
          {error}
        </div>
      )}

      {!loading && !error && penalties.length === 0 && (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-20 text-sm text-muted-foreground">
          No penalties recorded.
        </div>
      )}

      {!loading && !error && penalties.length > 0 && (
        <FilterBar
          summary={`${shown.length} of ${penalties.length} penalties`}
          active={active}
          onClear={clearFilters}
        >
          <SearchFilter
            label="Search penalties"
            placeholder="Member or reason"
            value={filters.search}
            onChange={(v) => setFilter("search", v)}
          />
          <SelectFilter
            label="Type"
            all="All types"
            options={optionsFrom(penalties.map((p) => p.penalty_type), penaltyTypeLabel)}
            value={filters.type}
            onChange={(v) => setFilter("type", v)}
          />
          <SelectFilter
            label="Cycle"
            all="All cycles"
            options={optionsFrom(penalties.map((p) => p.cycle), (cycle) => cycle).reverse()}
            value={filters.cycle}
            onChange={(v) => setFilter("cycle", v)}
          />
        </FilterBar>
      )}
      {!loading && !error && penalties.length > 0 && shown.length === 0 && (
        <NoMatches>No penalties match these filters.</NoMatches>
      )}

      {!loading && !error && shown.length > 0 && (
        <div className="space-y-8">
          {/* Outstanding */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-base font-medium">Outstanding</h2>
              {outstanding.length > 0 && (
                <span className="text-sm text-muted-foreground tabular-nums">{outstanding.length}</span>
              )}
            </div>

            {outstanding.length === 0 ? (
              <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                No outstanding penalties.
              </div>
            ) : (
              <>
                {/* Desktop */}
                <div className="hidden rounded-lg border md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Member</TableHead>
                        <TableHead>Cycle</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {outstanding.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>
                            <p className="font-medium">{p.member_name}</p>
                            <p className="font-mono text-xs text-muted-foreground">{p.member_number}</p>
                          </TableCell>
                          <TableCell className="text-sm">{p.cycle}</TableCell>
                          <TableCell>{penaltyTypeLabel(p.penalty_type)}</TableCell>
                          <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                            {p.reason || "—"}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatAmount(p.amount)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {p.auto_generated ? "Auto" : "Manual"}
                          </TableCell>
                          <TableCell className="text-right">
                            {p.auto_generated && p.receipt === null && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontalIcon className="h-4 w-4" />
                                    <span className="sr-only">Actions</span>
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onSelect={() => setWaiveTarget(p)}>
                                    Waive
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile */}
                <div className="flex flex-col gap-3 md:hidden">
                  {outstanding.map((p) => (
                    <div key={p.id} className="rounded-lg border p-4 text-sm">
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium">{p.member_name}</p>
                          <p className="font-mono text-xs text-muted-foreground">{p.member_number}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-muted-foreground">{penaltyTypeLabel(p.penalty_type)}</span>
                          {p.auto_generated && p.receipt === null && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontalIcon className="h-4 w-4" />
                                  <span className="sr-only">Actions</span>
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => setWaiveTarget(p)}>
                                  Waive
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                        <span>Cycle: <span className="text-foreground">{p.cycle}</span></span>
                        <span>Amount: <span className="font-medium text-foreground">{formatAmount(p.amount)}</span></span>
                        {p.reason && (
                          <span className="col-span-2 truncate">Reason: {p.reason}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Waived */}
          {waived.length > 0 && (
            <section>
              <div className="mb-3 flex items-center gap-2">
                <h2 className="text-base font-medium">Waived</h2>
                <span className="text-xs text-muted-foreground">({waived.length})</span>
              </div>

              {/* Desktop */}
              <div className="hidden rounded-lg border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Cycle</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Waived at</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {waived.map((p) => (
                      <TableRow key={p.id} className="opacity-60">
                        <TableCell>
                          <p className="font-medium">{p.member_name}</p>
                          <p className="font-mono text-xs text-muted-foreground">{p.member_number}</p>
                        </TableCell>
                        <TableCell className="text-sm">{p.cycle}</TableCell>
                        <TableCell>{penaltyTypeLabel(p.penalty_type)}</TableCell>
                        <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                          {p.reason || "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatAmount(p.amount)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDate(p.waived_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile */}
              <div className="flex flex-col gap-3 md:hidden">
                {waived.map((p) => (
                  <div key={p.id} className="rounded-lg border p-4 text-sm opacity-60">
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{p.member_name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{p.member_number}</p>
                      </div>
                      <span className="text-muted-foreground">{penaltyTypeLabel(p.penalty_type)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                      <span>Cycle: <span className="text-foreground">{p.cycle}</span></span>
                      <span>Amount: <span className="font-medium text-foreground">{formatAmount(p.amount)}</span></span>
                      {p.waived_at && (
                        <span className="col-span-2">
                          Waived: {formatDate(p.waived_at)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Waive confirmation dialog */}
      <Dialog open={!!waiveTarget} onOpenChange={(open) => { if (!open) setWaiveTarget(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Waive penalty?</DialogTitle>
          </DialogHeader>
          {waiveTarget && (
            <p className="text-sm text-muted-foreground">
              This will waive the <span className="font-medium text-foreground">{formatAmount(waiveTarget.amount)} RWF</span> {penaltyTypeLabel(waiveTarget.penalty_type).toLowerCase()} penalty
              for <span className="font-medium text-foreground">{waiveTarget.member_name}</span> ({waiveTarget.cycle}).
              The obligation total will be reduced by the same amount.
            </p>
          )}
          <DialogFooter showCloseButton>
            <Button variant="destructive" onClick={handleWaive} disabled={waiving}>
              {waiving ? "Waiving…" : "Waive penalty"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
