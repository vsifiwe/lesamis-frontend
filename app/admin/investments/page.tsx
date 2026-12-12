"use client"

import { useEffect, useState } from "react"
import { MoreHorizontalIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { FilterBar, NoMatches, SearchFilter, SelectFilter } from "@/components/list-filters"
import { useFilters } from "@/hooks/use-filters"
import { api, ApiError } from "@/lib/api"
import { matchesSearch, matchesYear, optionsFrom, yearOptions } from "@/lib/filter"
import { formatAmount, formatDate } from "@/lib/format"
import { StatusBadge, statusLabel } from "@/components/status-badge"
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface Investment {
  id: string
  name: string
  investment_type: "shares" | "land" | "bond" | "other"
  investment_date: string
  amount_invested: string
  total_profit: string
  status: "active" | "exited" | "partial_exit"
  description: string
  created_by: string
  created_by_email: string
  created_at: string
  updated_at: string
}

const emptyForm = {
  name: "",
  investment_type: "",
  investment_date: "",
  amount_invested: "",
  status: "active",
  description: "",
}

const emptyProfitForm = {
  profit_date: "",
  amount: "",
  description: "",
}

function typeLabel(t: string) {
  switch (t) {
    case "shares": return "Shares"
    case "land":   return "Land"
    case "bond":   return "Bond"
    case "other":  return "Other"
    default:       return t
  }
}

function ActionsMenu({ investment, onRecordProfit }: {
  investment: Investment
  onRecordProfit: (inv: Investment) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontalIcon className="h-4 w-4" />
          <span className="sr-only">Actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onRecordProfit(investment)}>
          Record profit
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default function AdminInvestmentsPage() {
  const [investments, setInvestments] = useState<Investment[]>([])
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState<string | null>(null)

  // New investment dialog
  const [newOpen, setNewOpen]   = useState(false)
  const [form, setForm]         = useState(emptyForm)
  const [saving, setSaving]     = useState(false)

  // Record profit dialog
  const [profitTarget, setProfitTarget]   = useState<Investment | null>(null)
  const [profitForm, setProfitForm]       = useState(emptyProfitForm)
  const [savingProfit, setSavingProfit]   = useState(false)

  useEffect(() => {
    api
      .get<Investment[]>("/api/v1/investments/")
      .then(setInvestments)
      .catch((err) => {
        const msg =
          err instanceof ApiError
            ? `Failed to load investments (${err.status})`
            : "Could not reach the server."
        setError(msg)
      })
      .finally(() => setLoading(false))
  }, [])

  function set(field: keyof typeof emptyForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function setProfit(field: keyof typeof emptyProfitForm, value: string) {
    setProfitForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    try {
      const investment = await api.post<Investment>("/api/v1/investments/", {
        name: form.name,
        investment_type: form.investment_type,
        investment_date: form.investment_date,
        amount_invested: Number(form.amount_invested),
        status: form.status,
        description: form.description,
      })
      setInvestments((prev) => [investment, ...prev])
      setNewOpen(false)
      setForm(emptyForm)
      toast.success("Investment recorded.")
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as Record<string, string | string[]> | null
        const first =
          data &&
          (typeof Object.values(data)[0] === "string"
            ? (Object.values(data)[0] as string)
            : (Object.values(data)[0] as string[])[0])
        toast.error(first ?? `Failed to record investment (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleProfitSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!profitTarget) return
    setSavingProfit(true)
    try {
      await api.post(`/api/v1/investments/${profitTarget.id}/profit-entries/`, {
        profit_date: profitForm.profit_date,
        amount: Number(profitForm.amount),
        description: profitForm.description,
      })
      const updated = await api.get<Investment[]>("/api/v1/investments/")
      setInvestments(updated)
      setProfitTarget(null)
      setProfitForm(emptyProfitForm)
      toast.success(`Profit recorded for "${profitTarget.name}".`)
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as Record<string, string | string[]> | null
        const first =
          data &&
          (typeof Object.values(data)[0] === "string"
            ? (Object.values(data)[0] as string)
            : (Object.values(data)[0] as string[])[0])
        toast.error(first ?? `Failed to record profit (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setSavingProfit(false)
    }
  }
  const { filters, active, setFilter, clearFilters } = useFilters("investments", {
    search: "",
    type: "",
    status: "",
    year: "",
  })
  const shown = investments.filter(
    (inv) =>
      matchesSearch(filters.search, inv.name, inv.description) &&
      (!filters.type || inv.investment_type === filters.type) &&
      (!filters.status || inv.status === filters.status) &&
      matchesYear(filters.year, inv.investment_date)
  )

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Investments</h1>
          <p className="mt-1 text-sm text-muted-foreground">Track and manage the group&apos;s investment portfolio.</p>
        </div>
        <Button size="sm" onClick={() => setNewOpen(true)}>
          <PlusIcon className="mr-1.5 h-4 w-4" />
          New investment
        </Button>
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

      {!loading && !error && investments.length === 0 && (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-20 text-sm text-muted-foreground">
          No investments recorded yet.
        </div>
      )}

      {!loading && !error && investments.length > 0 && (
        <FilterBar
          summary={`${shown.length} of ${investments.length} investments`}
          active={active}
          onClear={clearFilters}
        >
          <SearchFilter
            label="Search investments"
            placeholder="Name or description"
            value={filters.search}
            onChange={(v) => setFilter("search", v)}
          />
          <SelectFilter
            label="Type"
            all="All types"
            options={optionsFrom(investments.map((inv) => inv.investment_type), typeLabel)}
            value={filters.type}
            onChange={(v) => setFilter("type", v)}
          />
          <SelectFilter
            label="Status"
            all="All statuses"
            options={optionsFrom(investments.map((inv) => inv.status), statusLabel)}
            value={filters.status}
            onChange={(v) => setFilter("status", v)}
          />
          <SelectFilter
            label="Year"
            all="All years"
            options={yearOptions(investments.map((inv) => inv.investment_date))}
            value={filters.year}
            onChange={(v) => setFilter("year", v)}
          />
        </FilterBar>
      )}
      {!loading && !error && investments.length > 0 && shown.length === 0 && (
        <NoMatches>No investments match these filters.</NoMatches>
      )}

      {!loading && !error && shown.length > 0 && (
        <>
          {/* Desktop */}
          <div className="hidden rounded-lg border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Profit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">{inv.name}</TableCell>
                    <TableCell>{typeLabel(inv.investment_type)}</TableCell>
                    <TableCell className="text-sm">{formatDate(inv.investment_date)}</TableCell>
                    <TableCell className="text-right font-medium">
                      {formatAmount(inv.amount_invested)}
                    </TableCell>
                    <TableCell className="text-right font-medium text-green-600 dark:text-green-400">
                      {parseFloat(inv.total_profit) > 0 ? `+${formatAmount(inv.total_profit)}` : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={inv.status} />
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                      {inv.description || "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <ActionsMenu investment={inv} onRecordProfit={setProfitTarget} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile */}
          <div className="flex flex-col gap-3 md:hidden">
            {shown.map((inv) => (
              <div key={inv.id} className="rounded-lg border p-4 text-sm">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <p className="font-medium">{inv.name}</p>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={inv.status} />
                    <ActionsMenu investment={inv} onRecordProfit={setProfitTarget} />
                  </div>
                </div>
                <div className="mb-2">
                  <span className="text-muted-foreground">{typeLabel(inv.investment_type)}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                  <span>Date: <span className="text-foreground">{formatDate(inv.investment_date)}</span></span>
                  <span>Amount: <span className="font-medium text-foreground">{formatAmount(inv.amount_invested)}</span></span>
                  <span>Profit: <span className={`font-medium ${parseFloat(inv.total_profit) > 0 ? "text-green-600 dark:text-green-400" : "text-foreground"}`}>
                    {parseFloat(inv.total_profit) > 0 ? `+${formatAmount(inv.total_profit)}` : "—"}
                  </span></span>
                </div>
                {inv.description && (
                  <p className="mt-2 truncate text-muted-foreground">{inv.description}</p>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* New investment dialog */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New investment</DialogTitle>
          </DialogHeader>
          <form id="new-investment-form" onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="inv-name">Name</FieldLabel>
                <Input
                  id="inv-name"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  required
                  placeholder="e.g. BRD Sustainability Bond"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="inv-type">Investment type</FieldLabel>
                <select
                  id="inv-type"
                  value={form.investment_type}
                  onChange={(e) => set("investment_type", e.target.value)}
                  required
                  className="w-full h-9 border border-input bg-input/30 px-3 text-sm"
                >
                  <option value="">Select a type…</option>
                  <option value="shares">Shares</option>
                  <option value="land">Land</option>
                  <option value="bond">Bond</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="inv-date">Investment date</FieldLabel>
                <Input
                  id="inv-date"
                  type="date"
                  value={form.investment_date}
                  onChange={(e) => set("investment_date", e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="inv-amount">Amount invested</FieldLabel>
                <Input
                  id="inv-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.amount_invested}
                  onChange={(e) => set("amount_invested", e.target.value)}
                  required
                  placeholder="0"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="inv-status">Status</FieldLabel>
                <select
                  id="inv-status"
                  value={form.status}
                  onChange={(e) => set("status", e.target.value)}
                  className="w-full h-9 border border-input bg-input/30 px-3 text-sm"
                >
                  <option value="active">Active</option>
                  <option value="exited">Exited</option>
                  <option value="partial_exit">Partial exit</option>
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="inv-description">Description</FieldLabel>
                <Input
                  id="inv-description"
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="Optional notes"
                />
              </Field>
            </FieldGroup>
          </form>
          <DialogFooter showCloseButton>
            <Button type="submit" form="new-investment-form" disabled={saving}>
              {saving ? "Saving…" : "Record investment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record profit dialog */}
      <Dialog open={!!profitTarget} onOpenChange={(open) => { if (!open) { setProfitTarget(null); setProfitForm(emptyProfitForm) } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record profit</DialogTitle>
            {profitTarget && (
              <p className="text-sm text-muted-foreground">{profitTarget.name}</p>
            )}
          </DialogHeader>
          <form id="profit-form" onSubmit={handleProfitSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="profit-date">Profit date</FieldLabel>
                <Input
                  id="profit-date"
                  type="date"
                  value={profitForm.profit_date}
                  onChange={(e) => setProfit("profit_date", e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="profit-amount">Amount</FieldLabel>
                <Input
                  id="profit-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={profitForm.amount}
                  onChange={(e) => setProfit("amount", e.target.value)}
                  required
                  placeholder="0"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="profit-description">Description</FieldLabel>
                <Input
                  id="profit-description"
                  value={profitForm.description}
                  onChange={(e) => setProfit("description", e.target.value)}
                  placeholder="Optional notes"
                />
              </Field>
            </FieldGroup>
          </form>
          <DialogFooter showCloseButton>
            <Button type="submit" form="profit-form" disabled={savingProfit}>
              {savingProfit ? "Saving…" : "Record profit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
