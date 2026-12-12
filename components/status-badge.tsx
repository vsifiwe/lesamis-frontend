import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

const LABELS: Record<string, string> = {
  paid_unconfirmed: "Submitted",
}

// Red is kept for what needs someone to act. Everything running normally stays
// neutral, and anything finished is quieter still.
const NEEDS_ACTION = new Set(["unpaid", "defaulted", "outstanding"])
const FINISHED = new Set([
  "archived",
  "cancelled",
  "closed",
  "exited",
  "historical",
  "inactive",
  "rejected",
  "voided",
  "waived",
])

export function statusLabel(status: string) {
  const text = LABELS[status] ?? status.replaceAll("_", " ")
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const finished = FINISHED.has(status)
  return (
    <Badge
      variant={NEEDS_ACTION.has(status) ? "destructive" : finished ? "outline" : "secondary"}
      className={cn(finished && "text-muted-foreground", className)}
    >
      {statusLabel(status)}
    </Badge>
  )
}
