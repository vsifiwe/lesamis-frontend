"use client"

import { useEffect, useState } from "react"
import { PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { FilterBar, NoMatches, SearchFilter, SelectFilter } from "@/components/list-filters"
import { useFilters } from "@/hooks/use-filters"
import { api, ApiError } from "@/lib/api"
import { matchesSearch, matchesYear, optionsFrom, yearOptions } from "@/lib/filter"
import { formatAmount, formatDate } from "@/lib/format"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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

interface FundAccount {
  id: string
  code: string
  name: string
}

interface OtherCharge {
  id: string
  charge_type: "bank_charge" | "adjustment" | "correction"
  amount: string
  direction: "debit" | "credit"
  fund_account: string
  fund_account_name: string
  charge_date: string
  description: string
  recorded_by_email: string
  created_at: string
}

const today = new Date().toISOString().slice(0, 10)

const emptyForm = {
  charge_type: "",
  direction: "",
  fund_account: "",
  amount: "",
  charge_date: today,
  description: "",
}

function directionLabel(d: string) {
  return d === "credit" ? "Credit" : "Debit"
}

function chargeTypeLabel(t: string) {
  switch (t) {
    case "bank_charge":  return "Bank charge"
    case "adjustment":   return "Adjustment"
    case "correction":   return "Correction"
    default:             return t
  }
}

export default function AdminOtherChargesPage() {
  const [charges, setCharges]           = useState<OtherCharge[]>([])
  const [fundAccounts, setFundAccounts] = useState<FundAccount[]>([])
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState<string | null>(null)

  const [newOpen, setNewOpen] = useState(false)
  const [form, setForm]       = useState(emptyForm)
  const [saving, setSaving]   = useState(false)

  useEffect(() => {
    Promise.all([
      api.get<OtherCharge[]>("/api/v1/other-charges/"),
      api.get<FundAccount[]>("/api/v1/fund-accounts/balances/"),
    ])
      .then(([c, fa]) => {
        setCharges(c)
        setFundAccounts(fa)
      })
      .catch((err) => {
        const msg =
          err instanceof ApiError
            ? `Failed to load data (${err.status})`
            : "Could not reach the server."
        setError(msg)
      })
      .finally(() => setLoading(false))
  }, [])

  function set(field: keyof typeof emptyForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    try {
      const charge = await api.post<OtherCharge>("/api/v1/other-charges/", {
        charge_type:  form.charge_type,
        direction:    form.direction,
        fund_account: form.fund_account,
        amount:       Number(form.amount),
        charge_date:  form.charge_date,
        description:  form.description,
      })
      setCharges((prev) => [charge, ...prev])
      setNewOpen(false)
      setForm(emptyForm)
      toast.success("Charge recorded.")
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as Record<string, string | string[]> | null
        const first =
          data &&
          (typeof Object.values(data)[0] === "string"
            ? (Object.values(data)[0] as string)
            : (Object.values(data)[0] as string[])[0])
        toast.error(first ?? `Failed to record charge (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setSaving(false)
    }
  }
  const { filters, active, setFilter, clearFilters } = useFilters("other-charges", {
    search: "",
    type: "",
    direction: "",
    fund: "",
    year: "",
  })
  const shown = charges.filter(
    (c) =>
      matchesSearch(filters.search, c.description, c.recorded_by_email) &&
      (!filters.type || c.charge_type === filters.type) &&
      (!filters.direction || c.direction === filters.direction) &&
      (!filters.fund || c.fund_account_name === filters.fund) &&
      matchesYear(filters.year, c.charge_date)
  )

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Other charges</h1>
          <p className="mt-1 text-sm text-muted-foreground">Record bank charges, adjustments, and corrections.</p>
        </div>
        <Button size="sm" onClick={() => setNewOpen(true)}>
          <PlusIcon className="mr-1.5 h-4 w-4" />
          New charge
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

      {!loading && !error && charges.length === 0 && (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-20 text-sm text-muted-foreground">
          No charges recorded yet.
        </div>
      )}

      {!loading && !error && charges.length > 0 && (
        <FilterBar
          summary={`${shown.length} of ${charges.length} charges`}
          active={active}
          onClear={clearFilters}
        >
          <SearchFilter
            label="Search charges"
            placeholder="Description or recorded by"
            value={filters.search}
            onChange={(v) => setFilter("search", v)}
          />
          <SelectFilter
            label="Type"
            all="All types"
            options={optionsFrom(charges.map((c) => c.charge_type), chargeTypeLabel)}
            value={filters.type}
            onChange={(v) => setFilter("type", v)}
          />
          <SelectFilter
            label="Direction"
            all="Debit and credit"
            options={optionsFrom(charges.map((c) => c.direction), directionLabel)}
            value={filters.direction}
            onChange={(v) => setFilter("direction", v)}
          />
          <SelectFilter
            label="Fund account"
            all="All funds"
            options={optionsFrom(charges.map((c) => c.fund_account_name), (name) => name)}
            value={filters.fund}
            onChange={(v) => setFilter("fund", v)}
          />
          <SelectFilter
            label="Year"
            all="All years"
            options={yearOptions(charges.map((c) => c.charge_date))}
            value={filters.year}
            onChange={(v) => setFilter("year", v)}
          />
        </FilterBar>
      )}
      {!loading && !error && charges.length > 0 && shown.length === 0 && (
        <NoMatches>No charges match these filters.</NoMatches>
      )}

      {!loading && !error && shown.length > 0 && (
        <>
          {/* Desktop */}
          <div className="hidden rounded-lg border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead>Fund account</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Recorded by</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="text-sm">{formatDate(c.charge_date)}</TableCell>
                    <TableCell>{chargeTypeLabel(c.charge_type)}</TableCell>
                    <TableCell>{directionLabel(c.direction)}</TableCell>
                    <TableCell className="text-sm">{c.fund_account_name}</TableCell>
                    <TableCell className="text-right font-medium">{formatAmount(c.amount)}</TableCell>
                    <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                      {c.description || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{c.recorded_by_email}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile */}
          <div className="flex flex-col gap-3 md:hidden">
            {shown.map((c) => (
              <div key={c.id} className="rounded-lg border p-4 text-sm">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <span>{chargeTypeLabel(c.charge_type)}</span>
                    <span className="text-muted-foreground">{directionLabel(c.direction)}</span>
                  </div>
                  <span className="font-medium">{formatAmount(c.amount)}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                  <span>Date: <span className="text-foreground">{formatDate(c.charge_date)}</span></span>
                  <span>Fund: <span className="text-foreground">{c.fund_account_name}</span></span>
                </div>
                {c.description && (
                  <p className="mt-2 truncate text-muted-foreground">{c.description}</p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">{c.recorded_by_email}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* New charge dialog */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New charge</DialogTitle>
          </DialogHeader>
          <form id="new-charge-form" onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="charge-type">Charge type</FieldLabel>
                <select
                  id="charge-type"
                  value={form.charge_type}
                  onChange={(e) => set("charge_type", e.target.value)}
                  required
                  className="w-full h-9 border border-input bg-input/30 px-3 text-sm"
                >
                  <option value="">Select a type…</option>
                  <option value="bank_charge">Bank charge</option>
                  <option value="adjustment">Adjustment</option>
                  <option value="correction">Correction</option>
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="charge-direction">Direction</FieldLabel>
                <select
                  id="charge-direction"
                  value={form.direction}
                  onChange={(e) => set("direction", e.target.value)}
                  required
                  className="w-full h-9 border border-input bg-input/30 px-3 text-sm"
                >
                  <option value="">Select a direction…</option>
                  <option value="debit">Debit</option>
                  <option value="credit">Credit</option>
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="charge-fund">Fund account</FieldLabel>
                <select
                  id="charge-fund"
                  value={form.fund_account}
                  onChange={(e) => set("fund_account", e.target.value)}
                  required
                  className="w-full h-9 border border-input bg-input/30 px-3 text-sm"
                >
                  <option value="">Select a fund account…</option>
                  {fundAccounts.map((fa) => (
                    <option key={fa.id} value={fa.id}>{fa.name}</option>
                  ))}
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="charge-amount">Amount</FieldLabel>
                <Input
                  id="charge-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => set("amount", e.target.value)}
                  required
                  placeholder="0"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="charge-date">Charge date</FieldLabel>
                <Input
                  id="charge-date"
                  type="date"
                  value={form.charge_date}
                  onChange={(e) => set("charge_date", e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="charge-description">
                  Description
                  {form.charge_type === "adjustment" && (
                    <span className="ml-1 text-xs text-muted-foreground">(min. 50 characters)</span>
                  )}
                </FieldLabel>
                <Input
                  id="charge-description"
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder={form.charge_type === "adjustment" ? "Explain the reason for this adjustment…" : "Optional notes"}
                  required={form.charge_type === "adjustment"}
                  minLength={form.charge_type === "adjustment" ? 50 : undefined}
                />
              </Field>
            </FieldGroup>
          </form>
          <DialogFooter showCloseButton>
            <Button type="submit" form="new-charge-form" disabled={saving}>
              {saving ? "Saving…" : "Record charge"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
