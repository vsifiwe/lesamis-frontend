"use client"

import { useEffect, useState } from "react"
import { MoreHorizontalIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { FilterBar, NoMatches, SearchFilter, SelectFilter } from "@/components/list-filters"
import { useFilters } from "@/hooks/use-filters"
import { api, ApiError } from "@/lib/api"
import { matchesSearch, matchesYear, optionsFrom, yearOptions } from "@/lib/filter"
import { formatAmount, formatDate } from "@/lib/format"
import { LoanRepaymentsDialog, type RepayableLoan } from "@/components/loan-repayments-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

// ── Types ─────────────────────────────────────────────────────────────────────

interface Member {
  id: string
  member_number: string
  first_name: string
  last_name: string
}

interface LoanProduct {
  id: string
  name: string
  duration_months: number
  interest_rate_percent: string
  is_active: boolean
  notes: string
}

interface Loan extends RepayableLoan {
  member: string
  member_number: string
  loan_product: string
  principal_amount: string
  interest_rate_percent_snapshot: string
  duration_months_snapshot: number
  first_due_date: string | null
  notes: string
  created_at: string
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatRate(r: string) {
  const n = parseFloat(r)
  return (Number.isInteger(n) ? n.toFixed(0) : n.toFixed(1)) + "%"
}

function formatDateInput(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function addOneMonth(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number)
  if (!year || !month || !day) return ""

  const targetYear = month === 12 ? year + 1 : year
  const targetMonthIndex = month === 12 ? 0 : month
  const lastDayOfTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate()
  const dueDate = new Date(targetYear, targetMonthIndex, Math.min(day, lastDayOfTargetMonth))

  return formatDateInput(dueDate)
}

const defaultIssuedDate = formatDateInput(new Date())

const emptyLoanForm = {
  member_id: "",
  loan_product_id: "",
  principal_amount: "",
  issued_date: defaultIssuedDate,
  first_due_date: addOneMonth(defaultIssuedDate),
  notes: "",
}

const emptyProductForm = {
  name: "",
  duration_months: "",
  interest_rate_percent: "",
  notes: "",
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AdminLoansPage() {
  // Loans tab
  const [loans, setLoans]           = useState<Loan[]>([])
  const [loansLoading, setLoansLoading] = useState(true)
  const [loansError, setLoansError] = useState<string | null>(null)

  // New loan dialog
  const [newLoanOpen, setNewLoanOpen] = useState(false)
  const [loanForm, setLoanForm]       = useState(emptyLoanForm)
  const [savingLoan, setSavingLoan]   = useState(false)
  const [members, setMembers]         = useState<Member[]>([])

  // Repayments dialog
  const [repaymentsLoanId, setRepaymentsLoanId] = useState<string | null>(null)

  // Loan products tab
  const [products, setProducts]     = useState<LoanProduct[]>([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError]     = useState<string | null>(null)

  // New product dialog
  const [newProductOpen, setNewProductOpen] = useState(false)
  const [productForm, setProductForm]       = useState(emptyProductForm)
  const [savingProduct, setSavingProduct]   = useState(false)

  // Archive dialog
  const [archiveTarget, setArchiveTarget] = useState<LoanProduct | null>(null)
  const [archiving, setArchiving]         = useState(false)

  // Loans filter
  const { filters, active, setFilter, clearFilters } = useFilters({
    search: "",
    status: "active",
    product: "",
    year: "",
  })

  useEffect(() => {
    // Fetch loans, loan products, and members in parallel
    Promise.all([
      api.get<Loan[]>("/api/v1/loans/"),
      api.get<LoanProduct[]>("/api/v1/loan-products/"),
      api.get<Member[]>("/api/v1/members/"),
    ]).then(([loansData, productsData, membersData]) => {
      setLoans(loansData)
      setProducts(productsData)
      setMembers(membersData)
    }).catch((err) => {
      const msg =
        err instanceof ApiError
          ? `Failed to load data (${err.status})`
          : "Could not reach the server."
      setLoansError(msg)
      setProductsError(msg)
    }).finally(() => {
      setLoansLoading(false)
      setProductsLoading(false)
    })
  }, [])

  // ── New loan ────────────────────────────────────────────────────────────────

  async function handleCreateLoan(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    const firstDueDate = addOneMonth(loanForm.issued_date)
    setSavingLoan(true)
    try {
      const loan = await api.post<Loan>("/api/v1/loans/", {
        member_id: loanForm.member_id,
        loan_product_id: loanForm.loan_product_id,
        principal_amount: loanForm.principal_amount,
        issued_date: loanForm.issued_date,
        first_due_date: firstDueDate,
        notes: loanForm.notes,
      })
      setLoans((prev) => [loan, ...prev])
      setNewLoanOpen(false)
      setLoanForm(emptyLoanForm)
      toast.success(`Loan issued to ${loan.member_name}.`)
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as Record<string, string | string[]> | null
        const first =
          data &&
          (typeof Object.values(data)[0] === "string"
            ? (Object.values(data)[0] as string)
            : (Object.values(data)[0] as string[])[0])
        toast.error(first ?? `Failed to create loan (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setSavingLoan(false)
    }
  }

  // ── New loan product ────────────────────────────────────────────────────────

  function handleProductFieldChange(e: React.ChangeEvent<HTMLInputElement>) {
    setProductForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleCreateProduct(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setSavingProduct(true)
    try {
      const product = await api.post<LoanProduct>("/api/v1/loan-products/", {
        name: productForm.name,
        duration_months: Number(productForm.duration_months),
        interest_rate_percent: Number(productForm.interest_rate_percent),
        notes: productForm.notes,
      })
      setProducts((prev) => [product, ...prev])
      setNewProductOpen(false)
      setProductForm(emptyProductForm)
      toast.success(`"${product.name}" created.`)
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as Record<string, string[]> | null
        const first = data && Object.values(data)[0]?.[0]
        toast.error(first ?? `Failed to create loan product (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setSavingProduct(false)
    }
  }

  // ── Archive ─────────────────────────────────────────────────────────────────

  async function handleArchive() {
    if (!archiveTarget) return
    setArchiving(true)
    try {
      await api.patch(`/api/v1/loan-products/${archiveTarget.id}/archive/`)
      setProducts((prev) =>
        prev.map((p) => (p.id === archiveTarget.id ? { ...p, is_active: false } : p))
      )
      setArchiveTarget(null)
      toast.success(`"${archiveTarget.name}" archived.`)
    } catch (err) {
      if (err instanceof ApiError) {
        const data = err.data as { detail?: string } | null
        toast.error(data?.detail ?? `Failed to archive (${err.status})`)
      } else {
        toast.error("Could not reach the server.")
      }
    } finally {
      setArchiving(false)
    }
  }

  const activeProducts  = products.filter((p) => p.is_active)
  const repaymentsLoan  = loans.find((l) => l.id === repaymentsLoanId)
  const filteredLoans   = loans.filter(
    (l) =>
      matchesSearch(filters.search, l.member_name, l.member_number) &&
      (!filters.status || l.status === filters.status) &&
      (!filters.product || l.loan_product_name === filters.product) &&
      matchesYear(filters.year, l.issued_date)
  )

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <>
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Loans</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage loan applications, approvals, and repayments.
        </p>
      </div>

      <Tabs defaultValue="loans">
        <TabsList>
          <TabsTrigger value="loans">Loans</TabsTrigger>
          <TabsTrigger value="loan-products">Loan products</TabsTrigger>
        </TabsList>

        {/* ── Loans tab ── */}
        <TabsContent value="loans" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Loans issued to members.</p>
            <Button size="sm" onClick={() => setNewLoanOpen(true)}>
              <PlusIcon className="mr-1.5 h-4 w-4" />
              New loan
            </Button>
          </div>

          {!loansLoading && !loansError && loans.length > 0 && (
            <FilterBar
              summary={`${filteredLoans.length} of ${loans.length} loans`}
              active={active}
              onClear={clearFilters}
            >
              <SearchFilter
                label="Search loans"
                placeholder="Member name or number"
                value={filters.search}
                onChange={(v) => setFilter("search", v)}
              />
              <SelectFilter
                label="Status"
                all="All statuses"
                options={optionsFrom(["active", ...loans.map((l) => l.status)], statusLabel)}
                value={filters.status}
                onChange={(v) => setFilter("status", v)}
              />
              <SelectFilter
                label="Product"
                all="All products"
                options={optionsFrom(loans.map((l) => l.loan_product_name), (name) => name)}
                value={filters.product}
                onChange={(v) => setFilter("product", v)}
              />
              <SelectFilter
                label="Year issued"
                all="Any year issued"
                options={yearOptions(loans.map((l) => l.issued_date))}
                value={filters.year}
                onChange={(v) => setFilter("year", v)}
              />
            </FilterBar>
          )}

          {loansLoading && (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-md" />
              ))}
            </div>
          )}

          {loansError && (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-16 text-sm text-destructive">
              {loansError}
            </div>
          )}

          {!loansLoading && !loansError && loans.length > 0 && filteredLoans.length === 0 && (
            <NoMatches>
              {filters.status === "active"
                ? "No active loans to show. Choose “All statuses” to include closed loans."
                : "No loans match these filters."}
            </NoMatches>
          )}

          {!loansLoading && !loansError && loans.length === 0 && (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-16 text-sm text-muted-foreground">
              No loans yet.
            </div>
          )}

          {!loansLoading && !loansError && filteredLoans.length > 0 && (
            <>
              {/* Desktop */}
              <div className="hidden rounded-lg border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Principal</TableHead>
                      <TableHead className="text-right">Total due</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead>
                      <TableHead className="text-right">Monthly</TableHead>
                      <TableHead>Issued</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLoans.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell>
                          <p className="font-medium">{l.member_name}</p>
                          <p className="font-mono text-xs text-muted-foreground">{l.member_number}</p>
                        </TableCell>
                        <TableCell className="min-w-36 text-sm whitespace-normal">{l.loan_product_name}</TableCell>
                        <TableCell className="text-right font-medium">{formatAmount(l.principal_amount)}</TableCell>
                        <TableCell className="text-right">{formatAmount(l.total_repayment_amount)}</TableCell>
                        <TableCell className="text-right font-medium">{formatAmount(l.outstanding_amount)}</TableCell>
                        <TableCell className="text-right">{formatAmount(l.monthly_installment_amount)}</TableCell>
                        <TableCell className="whitespace-nowrap text-sm">
                          <p>{formatDate(l.issued_date)}</p>
                          {l.first_due_date && (
                            <p className="text-xs text-muted-foreground">Due {formatDate(l.first_due_date)}</p>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={l.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="outline" size="sm" onClick={() => setRepaymentsLoanId(l.id)}>
                            Repayments
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile */}
              <div className="flex flex-col gap-3 md:hidden">
                {filteredLoans.map((l) => (
                  <div key={l.id} className="rounded-lg border p-4 text-sm">
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{l.member_name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{l.member_number}</p>
                      </div>
                      <StatusBadge status={l.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                      <span>Product: <span className="text-foreground">{l.loan_product_name}</span></span>
                      <span>Principal: <span className="font-medium text-foreground">{formatAmount(l.principal_amount)}</span></span>
                      <span>Total: <span className="text-foreground">{formatAmount(l.total_repayment_amount)}</span></span>
                      <span>Outstanding: <span className="font-medium text-foreground">{formatAmount(l.outstanding_amount)}</span></span>
                      <span>Monthly: <span className="text-foreground">{formatAmount(l.monthly_installment_amount)}</span></span>
                      <span>Issued: <span className="text-foreground">{formatDate(l.issued_date)}</span></span>
                      <span>First due: <span className="text-foreground">{formatDate(l.first_due_date)}</span></span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => setRepaymentsLoanId(l.id)}
                    >
                      Repayments
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        {/* ── Loan products tab ── */}
        <TabsContent value="loan-products" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Define the loan terms available to members.
            </p>
            <Button size="sm" onClick={() => setNewProductOpen(true)}>
              <PlusIcon className="mr-1.5 h-4 w-4" />
              New loan product
            </Button>
          </div>

          {productsLoading && (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-md" />
              ))}
            </div>
          )}

          {productsError && (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-16 text-sm text-destructive">
              {productsError}
            </div>
          )}

          {!productsLoading && !productsError && products.length === 0 && (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-16 text-sm text-muted-foreground">
              No loan products yet.
            </div>
          )}

          {!productsLoading && !productsError && products.length > 0 && (
            <>
              {/* Desktop */}
              <div className="hidden rounded-lg border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Interest rate</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {products.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell>{p.duration_months} months</TableCell>
                        <TableCell>{formatRate(p.interest_rate_percent)}</TableCell>
                        <TableCell>
                          <StatusBadge status={p.is_active ? "active" : "archived"} />
                        </TableCell>
                        <TableCell className="w-10">
                          <LoanProductActionsMenu
                            product={p}
                            onArchive={() => setArchiveTarget(p)}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile */}
              <div className="flex flex-col gap-3 md:hidden">
                {products.map((p) => (
                  <div key={p.id} className="rounded-lg border p-4 text-sm">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="font-medium">{p.name}</p>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={p.is_active ? "active" : "archived"} />
                        <LoanProductActionsMenu
                          product={p}
                          onArchive={() => setArchiveTarget(p)}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                      <span>Duration: <span className="text-foreground">{p.duration_months} months</span></span>
                      <span>Rate: <span className="text-foreground">{formatRate(p.interest_rate_percent)}</span></span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* ── Repayments dialog ── */}
      {repaymentsLoan && (
        <LoanRepaymentsDialog
          key={repaymentsLoan.id}
          loan={repaymentsLoan}
          onClose={() => setRepaymentsLoanId(null)}
          onRecorded={(updated) =>
            setLoans((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
          }
        />
      )}

      {/* ── New loan dialog ── */}
      <Dialog
        open={newLoanOpen}
        onOpenChange={(v) => {
          setNewLoanOpen(v)
          if (!v) setLoanForm(emptyLoanForm)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue new loan</DialogTitle>
          </DialogHeader>
          <form id="new-loan-form" onSubmit={handleCreateLoan}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="loan-member">Member</FieldLabel>
                <select
                  id="loan-member"
                  value={loanForm.member_id}
                  onChange={(e) => setLoanForm((p) => ({ ...p, member_id: e.target.value }))}
                  required
                  className="w-full h-9 border border-input bg-input/30 px-3 text-sm"
                >
                  <option value="">Select a member…</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.first_name} {m.last_name} ({m.member_number})
                    </option>
                  ))}
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="loan-product">Loan product</FieldLabel>
                <select
                  id="loan-product"
                  value={loanForm.loan_product_id}
                  onChange={(e) => setLoanForm((p) => ({ ...p, loan_product_id: e.target.value }))}
                  required
                  className="w-full h-9 border border-input bg-input/30 px-3 text-sm"
                >
                  <option value="">Select a product…</option>
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="loan-principal">Principal amount</FieldLabel>
                <Input
                  id="loan-principal"
                  type="number"
                  min={1}
                  step={1}
                  value={loanForm.principal_amount}
                  onChange={(e) => setLoanForm((p) => ({ ...p, principal_amount: e.target.value }))}
                  required
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field>
                  <FieldLabel htmlFor="loan-issued">Issued date</FieldLabel>
                  <Input
                    id="loan-issued"
                    type="date"
                    value={loanForm.issued_date}
                    onChange={(e) => {
                      const issuedDate = e.target.value
                      setLoanForm((p) => ({
                        ...p,
                        issued_date: issuedDate,
                        first_due_date: addOneMonth(issuedDate),
                      }))
                    }}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="loan-first-due">First due date</FieldLabel>
                  <Input
                    id="loan-first-due"
                    type="date"
                    value={loanForm.first_due_date}
                    readOnly
                    required
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="loan-notes">Notes</FieldLabel>
                <Input
                  id="loan-notes"
                  value={loanForm.notes}
                  onChange={(e) => setLoanForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </Field>
            </FieldGroup>
          </form>
          <DialogFooter showCloseButton>
            <Button type="submit" form="new-loan-form" disabled={savingLoan}>
              {savingLoan ? "Issuing…" : "Issue loan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── New loan product dialog ── */}
      <Dialog
        open={newProductOpen}
        onOpenChange={(v) => {
          setNewProductOpen(v)
          if (!v) setProductForm(emptyProductForm)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New loan product</DialogTitle>
          </DialogHeader>
          <form id="new-product-form" onSubmit={handleCreateProduct}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="product-name">Name</FieldLabel>
                <Input
                  id="product-name"
                  name="name"
                  value={productForm.name}
                  onChange={handleProductFieldChange}
                  required
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field>
                  <FieldLabel htmlFor="product-duration">Duration (months)</FieldLabel>
                  <Input
                    id="product-duration"
                    name="duration_months"
                    type="number"
                    min={1}
                    value={productForm.duration_months}
                    onChange={handleProductFieldChange}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="product-rate">Interest rate (%)</FieldLabel>
                  <Input
                    id="product-rate"
                    name="interest_rate_percent"
                    type="number"
                    min={0}
                    step={0.1}
                    placeholder="e.g. 5"
                    value={productForm.interest_rate_percent}
                    onChange={handleProductFieldChange}
                    required
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="product-notes">Notes</FieldLabel>
                <Input
                  id="product-notes"
                  name="notes"
                  value={productForm.notes}
                  onChange={handleProductFieldChange}
                />
              </Field>
            </FieldGroup>
          </form>
          <DialogFooter showCloseButton>
            <Button type="submit" form="new-product-form" disabled={savingProduct}>
              {savingProduct ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Archive confirm dialog ── */}
      <Dialog open={!!archiveTarget} onOpenChange={(v) => { if (!v) setArchiveTarget(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive loan product</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to archive{" "}
            <span className="font-medium text-foreground">{archiveTarget?.name}</span>?
            It will no longer be available for new loans.
          </p>
          <DialogFooter showCloseButton>
            <Button variant="destructive" onClick={handleArchive} disabled={archiving}>
              {archiving ? "Archiving…" : "Archive"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ── Three-dot actions menu ────────────────────────────────────────────────────

function LoanProductActionsMenu({
  product,
  onArchive,
}: {
  product: LoanProduct
  onArchive: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground">
          <MoreHorizontalIcon className="h-4 w-4" />
          <span className="sr-only">Actions for {product.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onSelect={onArchive}
          disabled={!product.is_active}
          className="text-destructive focus:text-destructive"
        >
          Archive
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
