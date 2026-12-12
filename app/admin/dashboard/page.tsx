"use client"

import { useEffect, useState } from "react"
import { InfoIcon } from "lucide-react"
import { FundSplit } from "@/components/fund-split"
import { LedgerList } from "@/components/ledger-list"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { Skeleton } from "@/components/ui/skeleton"
import { api, ApiError } from "@/lib/api"
import { formatAmount, formatRwf } from "@/lib/format"

interface FundAccount {
  id: string
  code: string
  name: string
  total_credits: number
  total_debits: number
  balance: number
}

interface FundSummary {
  total_credit: number
  total_debit: number
  current_available: number
  expected_total: number
  available_for_investment: number
  realized_profits: number
  cash_balance: number
  loan_receivables: number
  investment_assets: number
}

interface LoanSummary {
  total_loans_disbursed: number
  expected_interest: number
  total_loan_interest_paid: number  // total repaid: principal + interest
  fund_summary: FundSummary
}

interface Investment {
  id: string
  amount_invested: string
  total_profit: string
  status: "active" | "exited" | "partial_exit"
}

// ── Cash calculation ──────────────────────────────────────────────────────────

function CashExplanation({ fund }: { fund: FundSummary }) {
  return (
    <HoverCard openDelay={100}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          <InfoIcon className="size-3" />
          Explain
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="w-64" side="top">
        <p className="mb-3 text-sm font-medium">How cash is calculated</p>
        <dl className="space-y-1.5 text-sm tabular-nums">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Money in</dt>
            <dd>{formatAmount(fund.total_credit)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Money out</dt>
            <dd>−{formatAmount(fund.total_debit)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 pt-1.5">
            <dt className="font-medium">Cash available</dt>
            <dd className="total-rule py-0.5 font-medium">{formatAmount(fund.current_available)}</dd>
          </div>
        </dl>
      </HoverCardContent>
    </HoverCard>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────────

export default function AdminDashboardPage() {
  const [accounts, setAccounts]         = useState<FundAccount[]>([])
  const [loans, setLoans]               = useState<LoanSummary | null>(null)
  const [investments, setInvestments]   = useState<Investment[]>([])
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      api.get<FundAccount[]>("/api/v1/fund-accounts/balances/"),
      api.get<LoanSummary>("/api/v1/dashboard/summary/"),
      api.get<Investment[]>("/api/v1/investments/"),
    ])
      .then(([accs, summary, invs]) => {
        setAccounts(accs)
        setLoans(summary)
        setInvestments(invs)
      })
      .catch((err) => {
        setError(
          err instanceof ApiError
            ? `Failed to load dashboard (${err.status})`
            : "Could not reach the server."
        )
      })
      .finally(() => setLoading(false))
  }, [])

  const totalInvested  = investments.reduce((s, i) => s + parseFloat(i.amount_invested), 0)
  const totalProfit    = investments.reduce((s, i) => s + parseFloat(i.total_profit), 0)
  const roiPct         = totalInvested > 0 ? (totalProfit / totalInvested) * 100 : 0

  const ORDER = ["CAPITAL", "SOCIAL", "SOCIAL_PLUS"]
  const sorted = ORDER.map((code) => accounts.find((a) => a.code === code)).filter(Boolean) as FundAccount[]
  const extras = accounts.filter((a) => !ORDER.includes(a.code))
  const display = [...sorted, ...extras]

  const fund = loans?.fund_summary

  return (
    <>
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          What the group holds and where it is. All amounts in RWF.
        </p>
      </div>

      {loading && (
        <div className="space-y-8">
          <Skeleton className="h-80" />
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-40" />
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-20 text-sm text-destructive">
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="max-w-6xl space-y-10">
          {fund && (
            <FundSplit
              title="Where the money is"
              parts={[
                {
                  label: "Cash available",
                  note: <CashExplanation fund={fund} />,
                  amount: Number(fund.cash_balance),
                  color: "cash",
                },
                {
                  label: "Loans still to be repaid",
                  amount: Number(fund.loan_receivables),
                  color: "loans",
                },
                {
                  label: "Investments",
                  amount: Number(fund.investment_assets),
                  color: "investments",
                },
              ]}
            />
          )}

          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
            <LedgerList
              title="Cash by fund"
              rows={display.map((a) => ({ label: a.name, value: formatAmount(a.balance) }))}
              total={{
                label: "Cash available",
                value: formatRwf(display.reduce((sum, a) => sum + Number(a.balance), 0)),
              }}
            />
            {fund && (
              <LedgerList
                title="Fund overview"
                rows={[
                  { label: "Total credits", value: formatAmount(fund.total_credit) },
                  { label: "Total debits", value: formatAmount(fund.total_debit) },
                  { label: "Expected total", value: formatAmount(fund.expected_total) },
                  { label: "Available for investment", value: formatAmount(fund.available_for_investment) },
                ]}
              />
            )}
            {loans && (
              <LedgerList
                title="Loans"
                rows={[
                  { label: "Total lent", value: formatAmount(loans.total_loans_disbursed) },
                  { label: "Expected interest", value: formatAmount(loans.expected_interest) },
                  { label: "Total repaid", value: formatAmount(loans.total_loan_interest_paid) },
                ]}
              />
            )}
            {investments.length > 0 && (
              <LedgerList
                title="Investments"
                rows={[
                  { label: "Total invested", value: formatAmount(totalInvested) },
                  { label: "Total profit", value: formatAmount(totalProfit) },
                  { label: "Realized profit", value: formatAmount(fund?.realized_profits ?? 0) },
                  { label: "Return on investment", value: `${roiPct.toFixed(1)}%` },
                ]}
              />
            )}
          </div>
        </div>
      )}
    </>
  )
}
