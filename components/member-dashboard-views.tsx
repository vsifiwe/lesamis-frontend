"use client"

import { useEffect, useState } from "react"
import { LedgerList } from "@/components/ledger-list"
import { StatusBadge, statusLabel } from "@/components/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { FilterBar, SelectFilter } from "@/components/list-filters"
import { useFilters } from "@/hooks/use-filters"
import { api, ApiError } from "@/lib/api"
import { matchesYear, optionsFrom, yearOptions } from "@/lib/filter"
import { formatAmount, formatDate, formatRwf } from "@/lib/format"

interface FundAccount {
  id: string
  code: string
  name: string
  total_credits: number
  total_debits: number
  balance: number
}

interface MemberSummary {
  total_contributions: string
  active_loans: number
  active_loan_amount: string
  total_penalties: string
}

interface ReceivedItem {
  id: string
  cycle_year: number
  cycle_month: number
  amount_applied: string
  received_date: string
  payment_method: string
}

interface PendingItem {
  id: string
  cycle_year: number
  cycle_month: number
  due_date: string
  total_amount_expected: number
  amount_paid: string
  amount_outstanding: string
  status: "expected" | "partially_paid" | "paid_unconfirmed" | "unpaid"
}

interface PurchaseItem {
  id: string
  share_count_snapshot: number
  shares_to_grant: number | null
  share_unit_value_snapshot: number
  total_amount_expected: number
  amount_paid: string
  amount_outstanding: string
  status: "expected" | "partially_paid" | "paid_unconfirmed" | "confirmed" | "unpaid"
  created_at: string
}

interface ContributionsResponse {
  received: ReceivedItem[]
  pending: PendingItem[]
  purchases: PurchaseItem[]
}

interface Loan {
  id: string
  loan_product_name: string
  principal_amount: string
  interest_rate_percent_snapshot: string
  duration_months_snapshot: number
  total_repayment_amount: string
  monthly_installment_amount: string
  outstanding_amount: string
  total_paid: string
  issued_date: string
  first_due_date: string
  status: "active" | "closed" | "defaulted" | "cancelled"
}

interface Penalty {
  id: string
  cycle_year: number
  cycle_month: number
  penalty_type: "late_penalty" | "extra_late_penalty" | "manual"
  amount: string
  reason: string
  waived: boolean
  waived_at: string | null
  created_at: string
}

type ContributionRow =
  | {
      kind: "received"
      id: string
      year: number
      month: number
      date: string
      dateLabel: string
      amount: number
      status: "confirmed"
      paymentMethod: string
    }
  | {
      kind: "pending"
      id: string
      year: number
      month: number
      date: string
      dateLabel: string
      amount: number
      outstanding: number
      status: PendingItem["status"]
    }
  | {
      kind: "purchase"
      id: string
      date: string
      dateLabel: string
      amount: number
      outstanding: number
      label: string
      status: PurchaseItem["status"]
    }

// The year a row is for, which can differ from the year it was paid.
function rowYear(row: ContributionRow) {
  return row.kind === "purchase" ? row.date.slice(0, 4) : String(row.year)
}

function cycleLabel(year: number, month: number) {
  return new Date(year, month - 1).toLocaleString("en-US", { month: "long", year: "numeric" })
}

function errorMessage(err: unknown, subject: string) {
  if (err instanceof ApiError && err.status === 403) {
    return "No member profile is linked to this user account."
  }
  return err instanceof ApiError
    ? `Failed to load ${subject} (${err.status})`
    : "Could not reach the server."
}

function EmptyState({ children, destructive = false }: { children: React.ReactNode; destructive?: boolean }) {
  return (
    <div
      className={`flex flex-1 items-center justify-center rounded-lg border border-dashed py-20 text-sm ${
        destructive ? "text-destructive" : "text-muted-foreground"
      }`}
    >
      {children}
    </div>
  )
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  bank: "Bank",
  mobile_money: "Mobile money",
}

const PENALTY_TYPE_LABELS: Record<string, string> = {
  late_penalty: "Late",
  extra_late_penalty: "Extra late",
  manual: "Manual",
}

export function MemberDashboardHome() {
  const [accounts, setAccounts] = useState<FundAccount[]>([])
  const [summary, setSummary] = useState<MemberSummary | null>(null)
  const [loans, setLoans] = useState<Loan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      api.get<FundAccount[]>("/api/v1/fund-accounts/balances/"),
      api.get<MemberSummary>("/api/v1/me/summary/"),
      api.get<Loan[]>("/api/v1/me/loans/"),
    ])
      .then(([accs, memberSummary, memberLoans]) => {
        setAccounts(accs)
        setSummary(memberSummary)
        setLoans(memberLoans)
      })
      .catch((err) => setError(errorMessage(err, "dashboard")))
      .finally(() => setLoading(false))
  }, [])

  // The summary only carries the amount borrowed, so add up what is left.
  const activeLoans = loans.filter((loan) => loan.status === "active")
  const loansOwed = activeLoans.reduce((sum, loan) => sum + Number(loan.outstanding_amount), 0)

  const order = ["CAPITAL", "SOCIAL", "SOCIAL_PLUS"]
  const sorted = order.map((code) => accounts.find((a) => a.code === code)).filter(Boolean) as FundAccount[]
  const extras = accounts.filter((a) => !order.includes(a.code))
  const display = [...sorted, ...extras]

  return (
    <>
      <div>
        <h1 className="text-2xl font-medium tracking-tight">My information</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          What you have paid in and what you owe. All amounts in RWF.
        </p>
      </div>

      {error && <EmptyState destructive>{error}</EmptyState>}

      {!error && loading && (
        <div className="max-w-6xl space-y-10">
          <Skeleton className="h-32" />
          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        </div>
      )}

      {!error && !loading && summary && (
        <div className="max-w-6xl space-y-10">
          <section className="border bg-card p-5 sm:p-6">
            <h2 className="text-base font-medium">My contributions to date</h2>
            <p className="mt-4 text-3xl font-medium tracking-tight tabular-nums sm:text-5xl">
              {formatRwf(summary.total_contributions)}
            </p>
          </section>

          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
            <LedgerList
              title="What I owe"
              rows={[
                {
                  label: `Loans, ${activeLoans.length} active`,
                  value: formatAmount(loansOwed),
                },
                { label: "Outstanding penalties", value: formatAmount(summary.total_penalties) },
              ]}
            />
            <LedgerList
              title="Group fund balances"
              rows={display.map((a) => ({ label: a.name, value: formatAmount(a.balance) }))}
              total={{
                label: "Total",
                value: formatRwf(display.reduce((sum, a) => sum + Number(a.balance), 0)),
              }}
            />
          </div>
        </div>
      )}
    </>
  )
}

export function MemberContributionsView() {
  const [data, setData] = useState<ContributionsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<ContributionsResponse>("/api/v1/me/contributions/")
      .then(setData)
      .catch((err) => setError(errorMessage(err, "contributions")))
      .finally(() => setLoading(false))
  }, [])

  const rows: ContributionRow[] = data
    ? [
        ...data.received.map(
          (r): ContributionRow => ({
            kind: "received",
            id: r.id,
            year: r.cycle_year,
            month: r.cycle_month,
            date: r.received_date,
            dateLabel: formatDate(r.received_date),
            amount: Number(r.amount_applied),
            status: "confirmed",
            paymentMethod: r.payment_method,
          })
        ),
        ...data.pending.map(
          (p): ContributionRow => ({
            kind: "pending",
            id: p.id,
            year: p.cycle_year,
            month: p.cycle_month,
            date: p.due_date,
            dateLabel: `Due ${formatDate(p.due_date)}`,
            amount: p.total_amount_expected,
            outstanding: Number(p.amount_outstanding),
            status: p.status,
          })
        ),
        ...data.purchases.map(
          (p): ContributionRow => ({
            kind: "purchase",
            id: p.id,
            date: p.created_at,
            dateLabel: formatDate(p.created_at),
            amount: p.total_amount_expected,
            outstanding: Number(p.amount_outstanding),
            label: `${p.shares_to_grant ?? p.share_count_snapshot} share${
              (p.shares_to_grant ?? p.share_count_snapshot) !== 1 ? "s" : ""
            } × ${formatAmount(p.share_unit_value_snapshot)}`,
            status: p.status,
          })
        ),
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    : []

  const { filters, active, setFilter, clearFilters } = useFilters("my-contributions", { year: "", status: "" })
  const shown = rows.filter(
    (row) => matchesYear(filters.year, rowYear(row)) && (!filters.status || row.status === filters.status)
  )

  return (
    <>
      <div>
        <h1 className="text-2xl font-medium tracking-tight">My contributions</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your personal contribution history and upcoming payments. All amounts in RWF.</p>
      </div>

      {loading && <Skeleton className="h-64 rounded-xl" />}
      {error && <EmptyState destructive>{error}</EmptyState>}

      {!loading && !error && rows.length > 0 && (
        <FilterBar
          summary={`${shown.length} of ${rows.length} records`}
          active={active}
          onClear={clearFilters}
        >
          <SelectFilter
            label="Year"
            all="All years"
            options={yearOptions(rows.map(rowYear))}
            value={filters.year}
            onChange={(v) => setFilter("year", v)}
          />
          <SelectFilter
            label="Status"
            all="All statuses"
            options={optionsFrom(rows.map((row) => row.status), statusLabel)}
            value={filters.status}
            onChange={(v) => setFilter("status", v)}
          />
        </FilterBar>
      )}

      {!loading && !error && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cycle</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Method</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-sm text-muted-foreground">
                    {rows.length === 0 ? "No contributions found." : "No contributions match these filters."}
                  </TableCell>
                </TableRow>
              ) : (
                shown.map((row) => (
                  <TableRow key={row.kind + row.id}>
                    <TableCell className="font-medium">
                      {row.kind === "purchase" ? (
                        <span className="text-muted-foreground italic">Share purchase</span>
                      ) : (
                        cycleLabel(row.year, row.month)
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{row.dateLabel}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.kind === "received"
                        ? PAYMENT_METHOD_LABELS[row.paymentMethod] ?? row.paymentMethod
                        : row.kind === "purchase"
                          ? <span className="text-xs">{row.label}</span>
                          : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">{formatAmount(row.amount)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {row.kind === "received" ? "—" : formatAmount(row.outstanding)}
                    </TableCell>
                    <TableCell className="text-right">
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  )
}

export function MemberLoansView() {
  const [loans, setLoans] = useState<Loan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<Loan[]>("/api/v1/me/loans/")
      .then(setLoans)
      .catch((err) => setError(errorMessage(err, "loans")))
      .finally(() => setLoading(false))
  }, [])

  return (
    <>
      <div>
        <h1 className="text-2xl font-medium tracking-tight">My loans</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your active and past loans. All amounts in RWF.</p>
      </div>

      {loading && <Skeleton className="h-64 rounded-xl" />}
      {error && <EmptyState destructive>{error}</EmptyState>}

      {!loading && !error && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead className="text-right">Principal</TableHead>
                <TableHead className="text-right">Total repayment</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead className="text-right">Monthly</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loans.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-12 text-center text-sm text-muted-foreground">
                    No loans found.
                  </TableCell>
                </TableRow>
              ) : (
                loans.map((loan) => (
                  <TableRow key={loan.id}>
                    <TableCell className="font-medium">{loan.loan_product_name}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(loan.issued_date)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatAmount(loan.principal_amount)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatAmount(loan.total_repayment_amount)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatAmount(loan.total_paid)}</TableCell>
                    <TableCell className="text-right tabular-nums font-medium">{formatAmount(loan.outstanding_amount)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatAmount(loan.monthly_installment_amount)}
                    </TableCell>
                    <TableCell className="text-right">
                      <StatusBadge status={loan.status} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  )
}

export function MemberPenaltiesView() {
  const [penalties, setPenalties] = useState<Penalty[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<Penalty[]>("/api/v1/me/penalties/")
      .then(setPenalties)
      .catch((err) => setError(errorMessage(err, "penalties")))
      .finally(() => setLoading(false))
  }, [])

  return (
    <>
      <div>
        <h1 className="text-2xl font-medium tracking-tight">My penalties</h1>
        <p className="mt-1 text-sm text-muted-foreground">Penalties on your account and their status. All amounts in RWF.</p>
      </div>

      {loading && <Skeleton className="h-64 rounded-xl" />}
      {error && <EmptyState destructive>{error}</EmptyState>}

      {!loading && !error && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cycle</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {penalties.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center text-sm text-muted-foreground">
                    No penalties on your account.
                  </TableCell>
                </TableRow>
              ) : (
                penalties.map((penalty) => (
                  <TableRow key={penalty.id}>
                    <TableCell className="font-medium">{cycleLabel(penalty.cycle_year, penalty.cycle_month)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {PENALTY_TYPE_LABELS[penalty.penalty_type] ?? penalty.penalty_type}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{penalty.reason || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums font-medium">{formatAmount(penalty.amount)}</TableCell>
                    <TableCell className="text-right">
                      <StatusBadge status={penalty.waived ? "waived" : "outstanding"} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  )
}
