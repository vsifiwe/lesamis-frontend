import Link from "next/link"
import { Logo } from "@/components/logo-mark"
import { Button } from "@/components/ui/button"

export function LandingNav() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/">
          <Logo />
        </Link>
        <Button asChild variant="outline">
          <Link href="/login">Log in</Link>
        </Button>
      </div>
    </header>
  )
}
