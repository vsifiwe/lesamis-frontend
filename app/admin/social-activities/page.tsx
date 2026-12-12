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

interface SocialActivityRecord {
  id: string
  fund_account: string
  fund_account_code: string
  fund_account_name: string
  activity_date: string
  category: "event" | "support" | "visit"
  name: string
  description: string
  amount: string
  created_at: string
}

interface FundAccount {
  id: string
  code: string
  name: string
}

const emptyForm = {
  fund_account: "",
  activity_date: "",
  category: "",
  name: "",
  description: "",
  amount: "",
}

function categoryLabel(c: string) {
  switch (c) {
    case "event":   return "Event"
    case "support": return "Support"
    case "visit":   return "Visit"
    default:        return c
  }
}

export default function SocialActivitiesPage() {
  const [records, setRecords]           = useState<SocialActivityRecord[]>([])
  const [accounts, setAccounts]         = useState<FundAccount[]>([])
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState<string | null>(null)
  const [newOpen, setNewOpen]           = useState(false)
  const [form, setForm]                 = useState(emptyForm)
  const [saving, setSaving]             = useState(false)

  function fundName(code: string) {
    return accounts.find((a) => a.code === code)?.name ?? code
  }

  useEffect(() => {
    Promise.all([
      api.get<SocialActivityRecord[]>("/api/v1/social-activities/"),
      api.get<FundAccount[]>("/api/v1/fund-accounts/balances/"),
    ])
      .then(([recs, accs]) => {
        setRecords(recs)
        setAccounts(accs.filter((a) => a.code === "SOCIAL" || a.code === "SOCIAL_PLUS"))
      })
      .catch((err) => {
        setError(
          err instanceof ApiError
            ? `Failed to load social activities (${err.status})`
            : "Could not reach the server."
        )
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
      const record = await api.post<SocialActivityRecord>("/api/v1/social-activities/", {
        fund_account: form.fund_account,
        activity_date: form.activity_date,
        category: form.category,
        name: form.name,
        description: form.description,
        amount: Number(form.amount),
      })
      setRecords((prev) => [record, ...prev])
      setNewOpen(false)
      setForm(emptyForm)
      toast.success("Social activity recorded.")
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as Record<string, string | string[]> | null
        const first =
          data &&
          (typeof Object.values(data)[0] === "string"
            ? (Object.values(data)[0] as string)
            : (Object.values(data)[0] as string[])[0])
        toast.error(first ?? `Failed to record activity (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setSaving(false)
    }
  }

  const { filters, active, setFilter, clearFilters } = useFilters("social-activities", {
    search: "",
    category: "",
    fund: "",
    year: "",
  })
  const shown = records.filter(
    (r) =>
      matchesSearch(filters.search, r.name, r.description) &&
      (!filters.category || r.category === filters.category) &&
      (!filters.fund || r.fund_account_code === filters.fund) &&
      matchesYear(filters.year, r.activity_date)
  )
  const total = shown.reduce((s, r) => s + parseFloat(r.amount), 0)

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Social activities</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Wedding contributions, outings, meetings, and other social expenses.
          </p>
        </div>
        <Button size="sm" onClick={() => setNewOpen(true)}>
          <PlusIcon className="mr-1.5 h-4 w-4" />
          New record
        </Button>
      </div>

      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-md" />
          ))}
        </div>
      )}

      {error && (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-20 text-sm text-destructive">
          {error}
        </div>
      )}

      {!loading && !error && records.length === 0 && (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-20 text-sm text-muted-foreground">
          No social activities recorded yet.
        </div>
      )}

      {!loading && !error && records.length > 0 && (
        <FilterBar
          summary={`${shown.length} of ${records.length} records`}
          active={active}
          onClear={clearFilters}
        >
          <SearchFilter
            label="Search records"
            placeholder="Name or description"
            value={filters.search}
            onChange={(v) => setFilter("search", v)}
          />
          <SelectFilter
            label="Category"
            all="All categories"
            options={optionsFrom(records.map((r) => r.category), categoryLabel)}
            value={filters.category}
            onChange={(v) => setFilter("category", v)}
          />
          <SelectFilter
            label="Fund"
            all="All funds"
            options={optionsFrom(records.map((r) => r.fund_account_code), fundName)}
            value={filters.fund}
            onChange={(v) => setFilter("fund", v)}
          />
          <SelectFilter
            label="Year"
            all="All years"
            options={yearOptions(records.map((r) => r.activity_date))}
            value={filters.year}
            onChange={(v) => setFilter("year", v)}
          />
        </FilterBar>
      )}
      {!loading && !error && records.length > 0 && shown.length === 0 && (
        <NoMatches>No records match these filters.</NoMatches>
      )}

      {!loading && !error && shown.length > 0 && (
        <>
          {/* Desktop */}
          <div className="hidden rounded-lg border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Fund</TableHead>
                  <TableHead className="text-right">Amount (RWF)</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((rec) => (
                  <TableRow key={rec.id}>
                    <TableCell className="text-sm tabular-nums">{formatDate(rec.activity_date)}</TableCell>
                    <TableCell>{categoryLabel(rec.category)}</TableCell>
                    <TableCell className="font-medium">{rec.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {fundName(rec.fund_account_code)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatAmount(rec.amount)}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                      {rec.description || "—"}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/40 font-medium">
                  <TableCell colSpan={4} className="text-right text-sm text-muted-foreground">
                    {active ? "Total shown" : "Total"}
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="total-rule inline-block py-0.5">{formatAmount(total)}</span>
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableBody>
            </Table>
          </div>

          {/* Mobile */}
          <div className="flex flex-col gap-3 md:hidden">
            {shown.map((rec) => (
              <div key={rec.id} className="rounded-lg border p-4 text-sm">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <p className="font-medium">{rec.name}</p>
                  <span className="text-muted-foreground">{categoryLabel(rec.category)}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                  <span>Date: <span className="text-foreground">{formatDate(rec.activity_date)}</span></span>
                  <span>Fund: <span className="text-foreground">{fundName(rec.fund_account_code)}</span></span>
                  <span>
                    Amount:{" "}
                    <span className="font-medium text-foreground">{formatAmount(rec.amount)}</span>
                  </span>
                </div>
                {rec.description && (
                  <p className="mt-2 truncate text-muted-foreground">{rec.description}</p>
                )}
              </div>
            ))}
            <div className="rounded-lg border bg-muted/40 px-4 py-2 text-sm font-medium flex justify-between">
              <span className="text-muted-foreground">{active ? "Total shown" : "Total"}</span>
              <span>{formatAmount(total)}</span>
            </div>
          </div>
        </>
      )}

      {/* New Record dialog */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New social activity</DialogTitle>
          </DialogHeader>
          <form id="new-social-form" onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="soc-fund">Fund account</FieldLabel>
                <select
                  id="soc-fund"
                  value={form.fund_account}
                  onChange={(e) => set("fund_account", e.target.value)}
                  required
                  className="w-full h-9 border border-input bg-input/30 px-3 text-sm"
                >
                  <option value="">Select a fund…</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="soc-date">Date</FieldLabel>
                <Input
                  id="soc-date"
                  type="date"
                  value={form.activity_date}
                  onChange={(e) => set("activity_date", e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="soc-category">Category</FieldLabel>
                <select
                  id="soc-category"
                  value={form.category}
                  onChange={(e) => set("category", e.target.value)}
                  required
                  className="w-full h-9 border border-input bg-input/30 px-3 text-sm"
                >
                  <option value="">Select a category…</option>
                  <option value="event">Event</option>
                  <option value="support">Support</option>
                  <option value="visit">Visit</option>
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="soc-name">Name</FieldLabel>
                <Input
                  id="soc-name"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  required
                  placeholder="e.g. Guhemba Jean & Marie"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="soc-amount">Amount (RWF)</FieldLabel>
                <Input
                  id="soc-amount"
                  type="number"
                  min="1"
                  step="1"
                  value={form.amount}
                  onChange={(e) => set("amount", e.target.value)}
                  required
                  placeholder="0"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="soc-description">Description</FieldLabel>
                <Input
                  id="soc-description"
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="Optional notes"
                />
              </Field>
            </FieldGroup>
          </form>
          <DialogFooter showCloseButton>
            <Button type="submit" form="new-social-form" disabled={saving}>
              {saving ? "Saving…" : "Record activity"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
