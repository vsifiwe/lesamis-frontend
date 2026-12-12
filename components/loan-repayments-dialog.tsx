"use client"

import { useState } from "react"
import { toast } from "sonner"
import { api, ApiError } from "@/lib/api"
import { formatDate, formatExactAmount } from "@/lib/format"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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

const METHOD_LABELS = { bank: "Bank", cash: "Cash", mobile_money: "Mobile money" }

export interface LoanRepayment {
  id: string
  amount_paid: string
  paid_date: string | null
  payment_method: keyof typeof METHOD_LABELS
  notes: string
  recorded_by_email: string | null
}

export interface RepayableLoan {
  id: string
  member_name: string
  loan_product_name: string
  total_repayment_amount: string
  monthly_installment_amount: string
  total_paid: string
  outstanding_amount: string
  issued_date: string | null
  status: string
  repayments: LoanRepayment[]
}

function today() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

function firstError(data: unknown): string | undefined {
  const value = data && typeof data === "object" ? Object.values(data)[0] : undefined
  const message = Array.isArray(value) ? value[0] : value
  return typeof message === "string" ? message : undefined
}

// Suggest one installment, or whatever is left when that is less.
function emptyForm(loan: RepayableLoan) {
  return {
    amount_paid: String(
      Math.min(Number(loan.monthly_installment_amount), Number(loan.outstanding_amount))
    ),
    paid_date: today(),
    payment_method: "bank",
    notes: "",
  }
}

/** Mount with a `key` of the loan id so the form starts fresh for each loan. */
export function LoanRepaymentsDialog<T extends RepayableLoan>({
  loan,
  onClose,
  onRecorded,
}: {
  loan: T
  onClose: () => void
  onRecorded: (loan: T) => void
}) {
  const [form, setForm] = useState(() => emptyForm(loan))
  const [saving, setSaving] = useState(false)
  const canRepay = loan.status === "active" && Number(loan.outstanding_amount) > 0

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    try {
      const updated = await api.post<T>(`/api/v1/loans/${loan.id}/repayments/`, form)
      onRecorded(updated)
      setForm(emptyForm(updated))
      toast.success(
        updated.status === "closed"
          ? `Repayment recorded. ${updated.member_name}'s loan is fully repaid.`
          : `Repayment recorded. ${formatExactAmount(updated.outstanding_amount)} outstanding.`
      )
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(firstError(err.data) ?? `Failed to record repayment (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Loan repayments</DialogTitle>
          <DialogDescription>
            {loan.member_name} · {loan.loan_product_name}
          </DialogDescription>
        </DialogHeader>

        <dl className="grid grid-cols-3 gap-2 rounded-lg border p-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Total due</dt>
            <dd className="tabular-nums">{formatExactAmount(loan.total_repayment_amount)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Paid</dt>
            <dd className="tabular-nums">{formatExactAmount(loan.total_paid)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Outstanding</dt>
            <dd className="font-medium tabular-nums">{formatExactAmount(loan.outstanding_amount)}</dd>
          </div>
        </dl>

        {loan.repayments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No repayments recorded yet.</p>
        ) : (
          <ul className="max-h-40 divide-y overflow-y-auto rounded-lg border text-sm">
            {loan.repayments.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <p>{r.paid_date ? formatDate(r.paid_date) : "Undated (imported)"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[METHOD_LABELS[r.payment_method], r.notes].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className="font-medium tabular-nums">{formatExactAmount(r.amount_paid)}</span>
              </li>
            ))}
          </ul>
        )}

        {canRepay && (
          <form id="repayment-form" onSubmit={handleSubmit}>
            <FieldGroup>
              <div className="grid grid-cols-2 gap-2">
                <Field>
                  <FieldLabel htmlFor="repayment-amount">Amount received</FieldLabel>
                  <Input
                    id="repayment-amount"
                    type="number"
                    min={0.01}
                    max={Number(loan.outstanding_amount)}
                    step={0.01}
                    value={form.amount_paid}
                    onChange={(e) => setForm((p) => ({ ...p, amount_paid: e.target.value }))}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="repayment-date">Date received</FieldLabel>
                  <Input
                    id="repayment-date"
                    type="date"
                    min={loan.issued_date ?? undefined}
                    max={today()}
                    value={form.paid_date}
                    onChange={(e) => setForm((p) => ({ ...p, paid_date: e.target.value }))}
                    required
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="repayment-method">Payment method</FieldLabel>
                <Select
                  value={form.payment_method}
                  onValueChange={(v) => setForm((p) => ({ ...p, payment_method: v }))}
                >
                  <SelectTrigger id="repayment-method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(METHOD_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="repayment-notes">Notes (optional)</FieldLabel>
                <Input
                  id="repayment-notes"
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </Field>
            </FieldGroup>
          </form>
        )}

        <DialogFooter showCloseButton>
          {canRepay && (
            <Button type="submit" form="repayment-form" disabled={saving}>
              {saving ? "Recording…" : "Record repayment"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
