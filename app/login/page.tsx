import Link from "next/link"
import { LoginForm } from "@/components/login-form"
import { Logo } from "@/components/logo-mark"

export default function Page() {
  return (
    <div className="paper flex min-h-svh w-full flex-col items-center justify-center bg-background p-6 text-foreground md:p-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 inline-flex">
          <Logo />
        </Link>
        <LoginForm />
      </div>
    </div>
  )
}
