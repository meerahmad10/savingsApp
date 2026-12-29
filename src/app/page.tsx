import Link from "next/link";
import {
  ArrowRight,
  Check,
  Leaf,
  Lock,
  ShieldCheck,
  Trophy,
  Users,
  Grid3X3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSession } from "@/lib/auth";

const PREVIEW_COMPLETED = new Set([1, 2, 5, 7, 10, 12, 15, 20, 24, 25, 30, 35, 40, 42, 45, 50]);

export default async function LandingPage() {
  const session = await getSession();

  return (
    <div className="min-h-screen bg-background">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Leaf className="h-5 w-5" />
            </div>
            <span className="font-serif text-xl font-bold tracking-tight">
              Farewell Fund
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {session ? (
              <Button asChild size="sm">
                <Link href="/dashboard">
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden py-16 sm:py-24">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_rgba(33,96,69,0.12),_transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(46,120,88,0.2),_transparent_60%)]" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span>365-Day Group Savings Challenge</span>
            </div>

            <h1 className="font-serif text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Save for your university farewell,{" "}
              <span className="text-emerald-700 dark:text-emerald-400">
                one day at a time.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Pick any number from 1 to 365 PKR whenever you save. Every friend
              gets their own interactive chart worth{" "}
              <strong className="text-foreground">Rs. 66,795</strong> — with
              live group dashboards, leaderboards, and a full audit trail.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild size="lg">
                <Link href={session ? "/dashboard" : "/register"}>
                  Start a Savings Group
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/groups/join">Join with Invite Code</Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-600" />
                365 × 366 / 2 = Rs. 66,795
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-emerald-600" />
                Secured with MongoDB Atlas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="h-4 w-4 text-emerald-600" />
                Real-time leaderboards
              </span>
            </div>
          </div>

          {/* Visual 365 Mini Preview */}
          <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-forest-950/5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  University Farewell 2027
                </p>
                <p className="font-serif text-2xl font-bold">Rs. 14,820 saved</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                22.2% done
              </span>
            </div>

            <div className="mb-4 h-2.5 w-full overflow-hidden rounded-full bg-secondary">
              <div className="h-full w-[44%] rounded-full bg-emerald-600" />
            </div>

            <div className="grid grid-cols-10 gap-1.5">
              {Array.from({ length: 50 }, (_, i) => i + 1).map((n) => {
                const done = PREVIEW_COMPLETED.has(n);
                return (
                  <div
                    key={n}
                    className={`flex aspect-square items-center justify-center rounded-lg text-[10px] font-semibold ${
                      done
                        ? "bg-emerald-600 text-white"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {done ? <Check className="h-3 w-3 stroke-[3]" /> : n}
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-center text-xs text-muted-foreground">
              Preview of tiles 1–50 • Your full chart tracks all 365 days dynamically
            </p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-border/70 bg-card/50 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-12 max-w-2xl">
            <h2 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">
              Built for real friend groups.
            </h2>
            <p className="mt-2 text-muted-foreground">
              No spreadsheets or lost WhatsApp messages. Every deposit is saved
              atomically in MongoDB Atlas with full ownership protection.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Grid3X3,
                title: "Independent 365 Grid",
                desc: "Save Rs. 1 to Rs. 365 in any order. Skip days or complete multiple tiles in one sitting.",
              },
              {
                icon: Users,
                title: "Invite Links & Roles",
                desc: "Create groups, share 8-character invite codes, manage members, and transfer ownership.",
              },
              {
                icon: Trophy,
                title: "Live Leaderboards",
                desc: "Compare by highest total saved, most completed numbers, or completion percentage.",
              },
              {
                icon: ShieldCheck,
                title: "Audit Trail & Undo",
                desc: "Unique indexes prevent duplicates. Reverse accidental deposits safely with full audit logs.",
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-border bg-card p-6 shadow-sm"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-forest-100 text-forest-800 dark:bg-forest-900 dark:text-emerald-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold">{feat.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <Leaf className="h-4 w-4 text-emerald-600" />
            <span>Farewell Fund</span>
          </div>
          <p>Next.js App Router • TypeScript • MongoDB Atlas • Recharts</p>
        </div>
      </footer>
    </div>
  );
}
