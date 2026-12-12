"use client"

import { useEffect, useRef, useState } from "react"
import { PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { DateFilter, FilterBar, NoMatches, SearchFilter, SelectFilter } from "@/components/list-filters"
import { useFilters } from "@/hooks/use-filters"
import { api, ApiError } from "@/lib/api"
import { matchesSearch, optionsFrom } from "@/lib/filter"
import { formatAmount, formatDate } from "@/lib/format"
import { StatusBadge, statusLabel } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

// ── Types ─────────────────────────────────────────────────────────────────────

interface Obligation {
  id: string
  member: string
  member_number: string
  member_name: string
  contribution_cycle: string
  cycle: string
  obligation_type: "contribution" | "share_purchase"
  share_count_snapshot: number
  shares_to_grant: number | null
  share_unit_value_snapshot: number
  capital_amount_expected: number
  social_amount_expected: number
  social_plus_amount_expected: number
  total_amount_expected: number
  amount_paid: string
  amount_outstanding: string
  status: string
}

interface ReceiptItem {
  id: string
  obligation: string
  member_number: string
  member_name: string
  amount_applied: string
}

interface Receipt {
  id: string
  amount_received: string
  received_date: string
  payment_method: string
  status: string
  confirmed_by_email: string
  created_by_email: string
  created_at: string
  notes: string
  items: ReceiptItem[]
}

interface CursorPage<T> {
  next: string | null
  previous: string | null
  results: T[]
}

interface MemberOption {
  id: string
  member_number: string
  first_name: string
  last_name: string
}

interface AdvancePreviewMonth {
  cycle_id: string
  year: number
  month: number
  label: string
  obligation_id: string
  capital_amount_expected: number
  social_amount_expected: number
  social_plus_amount_expected: number
  total_amount_expected: number
  amount_paid: string
  amount_outstanding: string
}

interface AdvancePreview {
  member_id: string
  member_name: string
  months: AdvancePreviewMonth[]
  amount_received: string
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function methodLabel(m: string) {
  return { cash: "Cash", bank: "Bank", mobile_money: "Mobile money" }[m] ?? m
}

function obligationLabel(o: Obligation) {
  if (o.obligation_type === "share_purchase") {
    const shares = o.shares_to_grant ?? o.share_count_snapshot
    return `${shares} share${shares !== 1 ? "s" : ""} purchase`
  }
  return o.cycle
}

const SHARE_PURCHASE = "share_purchase"

function obligationPeriod(o: Obligation) {
  return o.obligation_type === "share_purchase" ? SHARE_PURCHASE : o.cycle
}

const METHOD_OPTIONS = ["bank", "cash", "mobile_money"].map((m) => ({ value: m, label: methodLabel(m) }))

const noReceiptFilters = { member: "", payment_method: "", received_from: "", received_to: "" }

// Receipts come a page at a time, so the server does the filtering.
function receiptsPath(filters: typeof noReceiptFilters) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString()
  return `/api/v1/receipts/${query ? `?${query}` : ""}`
}

function cursorPath(url: string) {
  try {
    const parsed = new URL(url)
    return `${parsed.pathname}${parsed.search}`
  } catch {
    return url
  }
}

const today = new Date().toISOString().slice(0, 10)

const emptyForm = {
  received_date: today,
  payment_method: "bank",
  notes: "",
  selections: {} as Record<string, string>,
}

const emptyAdvanceForm = {
  member_id: "",
  months_ahead: "1",
  received_date: today,
  payment_method: "bank",
  notes: "",
}

// ── Skeletons ─────────────────────────────────────────────────────────────────

function TableSkeleton({ rows = 4, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            {Array.from({ length: cols }).map((_, i) => (
              <TableHead key={i}><Skeleton className="h-4 w-20" /></TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }).map((_, r) => (
            <TableRow key={r}>
              {Array.from({ length: cols }).map((_, c) => (
                <TableCell key={c}><Skeleton className="h-4 w-full" /></TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-lg border p-4 space-y-2">
          <div className="flex justify-between">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-16" />
          </div>
          <Skeleton className="h-3 w-24" />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AdminContributionsPage() {
  const [obligations, setObligations] = useState<Obligation[]>([])
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [receiptNext, setReceiptNext] = useState<string | null>(null)
  const [receiptPrevious, setReceiptPrevious] = useState<string | null>(null)
  const [receiptsLoading, setReceiptsLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [advanceDialogOpen, setAdvanceDialogOpen] = useState(false)
  const [advanceForm, setAdvanceForm] = useState(emptyAdvanceForm)
  const [advancePreview, setAdvancePreview] = useState<AdvancePreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [savingAdvance, setSavingAdvance] = useState(false)
  const [members, setMembers] = useState<MemberOption[]>([])

  const pendingFilters = useFilters("pending-obligations", { search: "", period: "", status: "" })
  const receiptFilters = useFilters("receipts", noReceiptFilters)
  const latestRequest = useRef(0)

  function changeReceiptFilter(name: keyof typeof noReceiptFilters, value: string) {
    receiptFilters.setFilter(name, value)
    void loadReceipts(receiptsPath({ ...receiptFilters.filters, [name]: value }))
  }

  function applyReceiptPage(page: CursorPage<Receipt>) {
    setReceipts(page.results)
    setReceiptNext(page.next)
    setReceiptPrevious(page.previous)
  }

  async function loadReceipts(path: string) {
    const request = ++latestRequest.current
    setReceiptsLoading(true)
    try {
      const page = await api.get<CursorPage<Receipt>>(path)
      // Ignore an answer that a newer filter has overtaken.
      if (request === latestRequest.current) applyReceiptPage(page)
    } catch (err) {
      if (request !== latestRequest.current) return
      setError(
        err instanceof ApiError
          ? `Failed to load receipts (${err.status})`
          : "Could not reach the server."
      )
    } finally {
      if (request === latestRequest.current) setReceiptsLoading(false)
    }
  }

  useEffect(() => {
    Promise.all([
      api.get<Obligation[]>("/api/v1/obligations/"),
      api.get<CursorPage<Receipt>>(receiptsPath(receiptFilters.filters)),
      api.get<MemberOption[]>("/api/v1/members/"),
    ])
      .then(([obs, receiptPage, memberList]) => {
        setObligations(obs)
        applyReceiptPage(receiptPage)
        setMembers(memberList)
      })
      .catch((err) => {
        setError(
          err instanceof ApiError
            ? `Failed to load data (${err.status})`
            : "Could not reach the server."
        )
      })
      .finally(() => setLoading(false))
    // Load once; later filter changes go through changeReceiptFilter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pending = obligations.filter((o) => o.status !== "confirmed")
  const shownPending = pending.filter(
    (o) =>
      matchesSearch(pendingFilters.filters.search, o.member_name, o.member_number) &&
      (!pendingFilters.filters.period || obligationPeriod(o) === pendingFilters.filters.period) &&
      (!pendingFilters.filters.status || o.status === pendingFilters.filters.status)
  )

  // ── Receipt form helpers ────────────────────────────────────────────────────

  function toggleObligation(id: string, defaultAmount: number) {
    setForm((prev) => {
      const next = { ...prev, selections: { ...prev.selections } }
      if (next.selections[id] !== undefined) {
        delete next.selections[id]
      } else {
        next.selections[id] = String(defaultAmount)
      }
      return next
    })
  }

  function setAmount(id: string, value: string) {
    setForm((prev) => ({
      ...prev,
      selections: { ...prev.selections, [id]: value },
    }))
  }

  const total = Object.values(form.selections).reduce(
    (sum, v) => sum + (parseFloat(v) || 0),
    0
  )

  function closeDialog() {
    setDialogOpen(false)
    setForm(emptyForm)
  }

  function closeAdvanceDialog() {
    setAdvanceDialogOpen(false)
    setAdvanceForm(emptyAdvanceForm)
    setAdvancePreview(null)
  }

  function updateAdvanceForm<K extends keyof typeof emptyAdvanceForm>(key: K, value: (typeof emptyAdvanceForm)[K]) {
    setAdvancePreview(null)
    setAdvanceForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handlePreviewAdvance(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!advanceForm.member_id) {
      toast.error("Select a member.")
      return
    }

    setPreviewLoading(true)
    try {
      const preview = await api.post<AdvancePreview>("/api/v1/contributions/advance-receipt/preview/", {
        member_id: advanceForm.member_id,
        months_ahead: Number(advanceForm.months_ahead),
        received_date: advanceForm.received_date,
        payment_method: advanceForm.payment_method,
        notes: advanceForm.notes,
      })
      setAdvancePreview(preview)
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as Record<string, string | string[]> | null
        const first =
          data &&
          (typeof Object.values(data)[0] === "string"
            ? (Object.values(data)[0] as string)
            : (Object.values(data)[0] as string[])[0])
        toast.error(first ?? `Failed to preview advance payment (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setPreviewLoading(false)
    }
  }

  async function handleCreateAdvance() {
    if (!advancePreview) {
      toast.error("Preview the advance payment first.")
      return
    }

    setSavingAdvance(true)
    try {
      const receipt = await api.post<Receipt>("/api/v1/contributions/advance-receipt/", {
        member_id: advanceForm.member_id,
        months_ahead: Number(advanceForm.months_ahead),
        received_date: advanceForm.received_date,
        payment_method: advanceForm.payment_method,
        notes: advanceForm.notes,
      })
      const [refreshedObligations, refreshedReceipts] = await Promise.all([
        api.get<Obligation[]>("/api/v1/obligations/"),
        api.get<CursorPage<Receipt>>(receiptsPath(receiptFilters.filters)),
      ])
      setObligations(refreshedObligations)
      applyReceiptPage(refreshedReceipts)
      closeAdvanceDialog()
      toast.success(`Advance payment recorded for ${receipt.items.length} month${receipt.items.length !== 1 ? "s" : ""}.`)
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as Record<string, string | string[]> | null
        const first =
          data &&
          (typeof Object.values(data)[0] === "string"
            ? (Object.values(data)[0] as string)
            : (Object.values(data)[0] as string[])[0])
        toast.error(first ?? `Failed to create advance payment (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setSavingAdvance(false)
    }
  }

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    const items = Object.entries(form.selections).map(([obligation_id, amount_applied]) => ({
      obligation_id,
      amount_applied,
    }))
    if (items.length === 0) {
      toast.error("Select at least one obligation.")
      return
    }

    setSaving(true)
    try {
      await api.post<Receipt>("/api/v1/receipts/", {
        amount_received: String(total),
        received_date: form.received_date,
        payment_method: form.payment_method,
        notes: form.notes,
        items,
      })

      const [refreshedObligations, refreshedReceipts] = await Promise.all([
        api.get<Obligation[]>("/api/v1/obligations/"),
        api.get<CursorPage<Receipt>>(receiptsPath(receiptFilters.filters)),
      ])
      setObligations(refreshedObligations)
      applyReceiptPage(refreshedReceipts)
      closeDialog()
      toast.success("Receipt created successfully.")
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as Record<string, string | string[]> | null
        const first =
          data &&
          (typeof Object.values(data)[0] === "string"
            ? (Object.values(data)[0] as string)
            : (Object.values(data)[0] as string[])[0])
        toast.error(first ?? `Failed to create receipt (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setSaving(false)
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Contributions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track member obligations and payment receipts.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setAdvanceDialogOpen(true)}>
            Advance payment
          </Button>
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <PlusIcon className="mr-1.5 h-4 w-4" />
            New receipt
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-destructive">
          {error}
        </div>
      )}

      {/* ── Pending obligations ── */}
      <div className="space-y-3">
        <h2 className="text-base font-medium">
          Pending obligations
        </h2>

        {!loading && pending.length > 0 && (
          <FilterBar
            summary={`${shownPending.length} of ${pending.length} obligations`}
            active={pendingFilters.active}
            onClear={pendingFilters.clearFilters}
          >
            <SearchFilter
              label="Search pending obligations"
              placeholder="Member name or number"
              value={pendingFilters.filters.search}
              onChange={(v) => pendingFilters.setFilter("search", v)}
            />
            <SelectFilter
              label="Type"
              all="All types"
              options={optionsFrom(pending.map(obligationPeriod), (p) =>
                p === SHARE_PURCHASE ? "Share purchases" : p
              ).reverse()}
              value={pendingFilters.filters.period}
              onChange={(v) => pendingFilters.setFilter("period", v)}
            />
            <SelectFilter
              label="Status"
              all="All statuses"
              options={optionsFrom(pending.map((o) => o.status), statusLabel)}
              value={pendingFilters.filters.status}
              onChange={(v) => pendingFilters.setFilter("status", v)}
            />
          </FilterBar>
        )}

        {loading ? (
          <>
            <div className="hidden md:block"><TableSkeleton rows={4} cols={9} /></div>
            <div className="md:hidden"><CardSkeleton count={3} /></div>
          </>
        ) : pending.length === 0 ? (
          <div className="flex items-center justify-center rounded-lg border border-dashed py-12 text-sm text-muted-foreground">
            No pending obligations.
          </div>
        ) : shownPending.length === 0 ? (
          <NoMatches>No obligations match these filters.</NoMatches>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden rounded-lg border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Capital</TableHead>
                    <TableHead className="text-right">Social</TableHead>
                    <TableHead className="text-right">Social+</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shownPending.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>
                        <p className="font-medium">{o.member_name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{o.member_number}</p>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p>{obligationLabel(o)}</p>
                          {o.obligation_type === "share_purchase" && (
                            <p className="text-xs text-muted-foreground">
                              {formatAmount(o.share_unit_value_snapshot)} per share
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{formatAmount(o.capital_amount_expected)}</TableCell>
                      <TableCell className="text-right">{formatAmount(o.social_amount_expected)}</TableCell>
                      <TableCell className="text-right">{formatAmount(o.social_plus_amount_expected)}</TableCell>
                      <TableCell className="text-right">{formatAmount(o.amount_paid)}</TableCell>
                      <TableCell className="text-right">{formatAmount(o.amount_outstanding)}</TableCell>
                      <TableCell className="text-right font-medium">{formatAmount(o.total_amount_expected)}</TableCell>
                      <TableCell>
                        <StatusBadge status={o.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile */}
            <div className="flex flex-col gap-3 md:hidden">
              {shownPending.map((o) => (
                <div key={o.id} className="rounded-lg border p-4 text-sm">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{o.member_name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{o.member_number}</p>
                    </div>
                    <StatusBadge status={o.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                    <span className="col-span-2 text-foreground">{obligationLabel(o)}</span>
                    <span>Capital: {formatAmount(o.capital_amount_expected)}</span>
                    <span>Social: {formatAmount(o.social_amount_expected)}</span>
                    <span>Social+: {formatAmount(o.social_plus_amount_expected)}</span>
                    <span>Paid: {formatAmount(o.amount_paid)}</span>
                    <span>Outstanding: {formatAmount(o.amount_outstanding)}</span>
                    <span className="font-medium text-foreground">Total: {formatAmount(o.total_amount_expected)}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <Separator />

      {/* ── Receipts ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-medium">
            Receipts
          </h2>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!receiptPrevious || loading || receiptsLoading}
              onClick={() => {
                if (receiptPrevious) void loadReceipts(cursorPath(receiptPrevious))
              }}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!receiptNext || loading || receiptsLoading}
              onClick={() => {
                if (receiptNext) void loadReceipts(cursorPath(receiptNext))
              }}
            >
              Next
            </Button>
          </div>
        </div>

        {!loading && (receipts.length > 0 || receiptFilters.active) && (
          <FilterBar
            active={receiptFilters.active}
            onClear={() => {
              receiptFilters.clearFilters()
              void loadReceipts(receiptsPath(noReceiptFilters))
            }}
          >
            <SelectFilter
              label="Member"
              all="All members"
              options={members
                .map((m) => ({
                  value: m.id,
                  label: `${m.first_name} ${m.last_name}`.trim() + ` (${m.member_number})`,
                }))
                .sort((a, b) => a.label.localeCompare(b.label))}
              value={receiptFilters.filters.member}
              onChange={(v) => changeReceiptFilter("member", v)}
            />
            <SelectFilter
              label="Payment method"
              all="All methods"
              options={METHOD_OPTIONS}
              value={receiptFilters.filters.payment_method}
              onChange={(v) => changeReceiptFilter("payment_method", v)}
            />
            <DateFilter
              label="From"
              value={receiptFilters.filters.received_from}
              max={receiptFilters.filters.received_to}
              onChange={(v) => changeReceiptFilter("received_from", v)}
            />
            <DateFilter
              label="To"
              value={receiptFilters.filters.received_to}
              min={receiptFilters.filters.received_from}
              onChange={(v) => changeReceiptFilter("received_to", v)}
            />
          </FilterBar>
        )}

        {loading || receiptsLoading ? (
          <>
            <div className="hidden md:block"><TableSkeleton rows={3} cols={5} /></div>
            <div className="md:hidden"><CardSkeleton count={2} /></div>
          </>
        ) : receipts.length === 0 ? (
          <div className="flex items-center justify-center rounded-lg border border-dashed py-12 text-sm text-muted-foreground">
            {receiptFilters.active ? "No receipts match these filters." : "No receipts yet."}
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden rounded-lg border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {receipts.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="whitespace-nowrap">{formatDate(r.received_date)}</TableCell>
                      <TableCell>
                        {r.items.length > 0 ? (
                          <div className="space-y-0.5">
                            {r.items.map((i) => (
                              <div key={i.id} className="flex items-baseline gap-1.5">
                                <span className="font-medium">{i.member_name}</span>
                                <span className="font-mono text-xs text-muted-foreground">
                                  {i.member_number}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  — {formatAmount(i.amount_applied)}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">{r.notes || "—"}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatAmount(r.amount_received)}
                      </TableCell>
                      <TableCell>{methodLabel(r.payment_method)}</TableCell>
                      <TableCell>
                        <StatusBadge status={r.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile */}
            <div className="flex flex-col gap-3 md:hidden">
              {receipts.map((r) => (
                <div key={r.id} className="rounded-lg border p-4 text-sm">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">{formatDate(r.received_date)}</span>
                    <span className="font-medium">{formatAmount(r.amount_received)}</span>
                  </div>
                  <div className="mb-2 flex gap-2">
                    <span className="text-muted-foreground">{methodLabel(r.payment_method)}</span>
                    <StatusBadge status={r.status} />
                  </div>
                  {r.items.length > 0 ? (
                    <div className="space-y-0.5">
                      {r.items.map((i) => (
                        <div key={i.id} className="flex justify-between text-muted-foreground">
                          <span>
                            {i.member_name}{" "}
                            <span className="font-mono text-xs">({i.member_number})</span>
                          </span>
                          <span>{formatAmount(i.amount_applied)}</span>
                        </div>
                      ))}
                    </div>
                  ) : r.notes ? (
                    <p className="text-muted-foreground">{r.notes}</p>
                  ) : null}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Create receipt Dialog ── */}
      <Dialog open={dialogOpen} onOpenChange={(v) => { if (!v) closeDialog() }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New receipt</DialogTitle>
          </DialogHeader>

          <form id="receipt-form" onSubmit={handleSubmit}>
            <FieldGroup>
              {/* Obligation picker */}
              <Field>
                <FieldLabel>Obligations</FieldLabel>
                {pending.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No pending obligations.</p>
                ) : (
                  <div className="max-h-56 overflow-y-auto rounded-md border divide-y">
                    {pending.map((o) => {
                      const checked = form.selections[o.id] !== undefined
                      return (
                        <div key={o.id} className="flex items-center gap-3 px-3 py-2.5">
                          <Checkbox
                            id={`ob-${o.id}`}
                            checked={checked}
                            onCheckedChange={() => toggleObligation(o.id, Number(o.amount_outstanding))}
                          />
                          <label
                            htmlFor={`ob-${o.id}`}
                            className="min-w-0 flex-1 cursor-pointer"
                          >
                            <p className="text-sm font-medium leading-none">
                              {o.member_name}
                              <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                                {o.member_number}
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">{obligationLabel(o)}</p>
                          </label>
                          <Input
                            type="number"
                            min={1}
                            className="w-28 text-right"
                            value={checked ? form.selections[o.id] : o.amount_outstanding}
                            disabled={!checked}
                            onChange={(e) => setAmount(o.id, e.target.value)}
                          />
                        </div>
                      )
                    })}
                  </div>
                )}
                {Object.keys(form.selections).length > 0 && (
                  <p className="pt-1 text-right text-xs text-muted-foreground">
                    Total:{" "}
                    <span className="total-rule inline-block py-0.5 font-medium text-foreground tabular-nums">{formatAmount(total)}</span>
                  </p>
                )}
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel htmlFor="receipt-method">Payment method</FieldLabel>
                  <Select
                    value={form.payment_method}
                    onValueChange={(v) => setForm((p) => ({ ...p, payment_method: v }))}
                  >
                    <SelectTrigger id="receipt-method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="bank">Bank</SelectItem>
                      <SelectItem value="mobile_money">Mobile money</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="receipt-date">Date received</FieldLabel>
                  <Input
                    id="receipt-date"
                    type="date"
                    value={form.received_date}
                    onChange={(e) => setForm((p) => ({ ...p, received_date: e.target.value }))}
                    required
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="receipt-notes">Notes (optional)</FieldLabel>
                <Input
                  id="receipt-notes"
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </Field>
            </FieldGroup>
          </form>

          <DialogFooter showCloseButton>
            <Button type="submit" form="receipt-form" disabled={saving}>
              {saving ? "Saving…" : "Create receipt"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={advanceDialogOpen} onOpenChange={(v) => { if (!v) closeAdvanceDialog() }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Advance payment</DialogTitle>
          </DialogHeader>

          <form id="advance-payment-form" onSubmit={handlePreviewAdvance}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="advance-member">Member</FieldLabel>
                <Select
                  value={advanceForm.member_id}
                  onValueChange={(v) => updateAdvanceForm("member_id", v)}
                >
                  <SelectTrigger id="advance-member">
                    <SelectValue placeholder="Select member" />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.first_name} {member.last_name} ({member.member_number})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel htmlFor="advance-months">Months ahead</FieldLabel>
                  <Input
                    id="advance-months"
                    type="number"
                    min={1}
                    value={advanceForm.months_ahead}
                    onChange={(e) => updateAdvanceForm("months_ahead", e.target.value)}
                    required
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="advance-date">Date received</FieldLabel>
                  <Input
                    id="advance-date"
                    type="date"
                    value={advanceForm.received_date}
                    onChange={(e) => updateAdvanceForm("received_date", e.target.value)}
                    required
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="advance-method">Payment method</FieldLabel>
                <Select
                  value={advanceForm.payment_method}
                  onValueChange={(v) => updateAdvanceForm("payment_method", v)}
                >
                  <SelectTrigger id="advance-method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="bank">Bank</SelectItem>
                    <SelectItem value="mobile_money">Mobile money</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="advance-notes">Notes (optional)</FieldLabel>
                <Input
                  id="advance-notes"
                  value={advanceForm.notes}
                  onChange={(e) => updateAdvanceForm("notes", e.target.value)}
                />
              </Field>

              {advancePreview && (
                <div className="rounded-md border">
                  <div className="border-b px-3 py-2 text-sm font-medium">
                    {advancePreview.member_name}
                  </div>
                  <div className="divide-y">
                    {advancePreview.months.map((month) => (
                      <div key={month.obligation_id} className="grid grid-cols-2 gap-2 px-3 py-2 text-sm">
                        <div>
                          <p className="font-medium">{month.label}</p>
                          <p className="text-xs text-muted-foreground">
                            Capital {formatAmount(month.capital_amount_expected)} / Social {formatAmount(month.social_amount_expected)} / Social+ {formatAmount(month.social_plus_amount_expected)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">{formatAmount(month.amount_outstanding)}</p>
                          <p className="text-xs text-muted-foreground">
                            Outstanding
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="border-t px-3 py-2 text-right text-sm font-medium">
                    Total <span className="total-rule ml-3 inline-block py-0.5 tabular-nums">{formatAmount(advancePreview.amount_received)}</span>
                  </div>
                </div>
              )}
            </FieldGroup>
          </form>

          <DialogFooter showCloseButton>
            {advancePreview ? (
              <Button type="button" onClick={handleCreateAdvance} disabled={savingAdvance}>
                {savingAdvance ? "Saving…" : "Record advance payment"}
              </Button>
            ) : (
              <Button type="submit" form="advance-payment-form" disabled={previewLoading}>
                {previewLoading ? "Previewing…" : "Preview"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
