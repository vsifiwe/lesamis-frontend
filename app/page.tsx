import Link from "next/link"
import { ExampleMonth } from "@/components/example-month"
import { LandingNav } from "@/components/landing-nav"
import { Logo } from "@/components/logo-mark"
import { Button } from "@/components/ui/button"

const features = [
  {
    title: "Monthly savings",
    description:
      "Each member pays in for the shares they hold. The book shows every month paid, what is still due and any penalty.",
  },
  {
    title: "Group investments",
    description:
      "Pooled savings go into bonds and other investments. Each one is recorded with what it cost and the profit it has paid.",
  },
  {
    title: "Social gatherings",
    description:
      "Visits, celebrations and support for members are paid from the social funds, and each one is written down.",
  },
]

const steps = [
  {
    title: "Log in to your account",
    description: "Use the email and password your group admin gave you.",
  },
  {
    title: "Check your contributions",
    description: "See each month you have paid and anything still due.",
  },
  {
    title: "Follow your loans and the funds",
    description: "See what is left on a loan and how much each group fund holds.",
  },
]

export default function Page() {
  return (
    <div className="paper flex min-h-svh flex-col bg-background text-foreground">
      <LandingNav />

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pt-24 lg:pb-28">
          <div>
            <h1 className="max-w-[12ch] text-[2.5rem] leading-[1.05] font-medium tracking-[-0.02em] text-balance sm:text-6xl lg:text-[4rem]">
              One cash book for all of Les Amis
            </h1>
            <p className="mt-6 max-w-[30rem] text-lg leading-7 text-muted-foreground">
              See what you have paid in, what you still owe and how much the group&apos;s funds
              hold. Private to members.
            </p>
            <Button asChild className="mt-8 h-12 px-6 text-base">
              <Link href="/login">Log in to your account</Link>
            </Button>
          </div>
          <ExampleMonth />
        </section>

        {/* What it records */}
        <section className="border-t">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-24">
            <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">What the book keeps</h2>
            <dl className="border-t">
              {features.map((feature) => (
                <div
                  key={feature.title}
                  className="grid gap-1.5 border-b py-6 sm:grid-cols-[12rem_1fr] sm:gap-8"
                >
                  <dt className="text-base font-medium">{feature.title}</dt>
                  <dd className="max-w-[34rem] text-base leading-6 text-muted-foreground">
                    {feature.description}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Getting started */}
        <section className="border-t">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-24">
            <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">Getting started</h2>
            <ol className="space-y-6">
              {steps.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span aria-hidden="true" className="w-4 shrink-0 text-base text-muted-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-base font-medium">{step.title}</h3>
                    <p className="mt-1 max-w-[34rem] text-base leading-6 text-muted-foreground">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Closing */}
        <section className="border-t bg-muted">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 py-14 sm:px-6 md:flex-row md:items-center lg:py-16">
            <div>
              <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">
                Your page is in the book
              </h2>
              <p className="mt-2 max-w-[34rem] text-base leading-6 text-muted-foreground">
                If you don&apos;t have a password yet, ask your group admin to set one up.
              </p>
            </div>
            <Button asChild className="h-12 px-6 text-base">
              <Link href="/login">Log in to your account</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Logo className="text-foreground" />
          <span>&copy; {new Date().getFullYear()} Les Amis. All rights reserved.</span>
        </div>
      </footer>
    </div>
  )
}
