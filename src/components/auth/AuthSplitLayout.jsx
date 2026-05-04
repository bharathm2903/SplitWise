import { Link } from "react-router-dom";
import { Receipt, Users, Wallet } from "lucide-react";

export function AuthSplitLayout({ children, title, subtitle }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Brand panel — Splitwise-inspired */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#1cc29f] via-[#17b08e] to-[#0d8a72] px-8 py-10 text-white lg:w-[46%] lg:min-h-screen lg:py-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />
        <div className="relative z-10">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 backdrop-blur">
              <Wallet className="h-5 w-5" aria-hidden />
            </span>
            Split
          </Link>
          <h1 className="mt-10 max-w-md text-3xl font-bold leading-tight tracking-tight lg:text-4xl">
            {title}
          </h1>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-white/90">
            {subtitle}
          </p>
          <ul className="mt-10 hidden space-y-4 text-sm text-white/85 sm:block">
            <li className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15">
                <Receipt className="h-5 w-5" aria-hidden />
              </span>
              <span>Split bills, rent, trips, and dinners fairly.</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15">
                <Users className="h-5 w-5" aria-hidden />
              </span>
              <span>Balances update as you add expenses and settlements.</span>
            </li>
          </ul>
        </div>
        <p className="relative z-10 mt-8 text-xs text-white/60 lg:mt-0">
          Not affiliated with Splitwise. Inspired UI for learning.
        </p>
      </aside>

      {/* Form panel */}
      <div className="flex flex-1 flex-col items-center justify-center bg-zinc-50 px-4 py-10 lg:px-12">
        <div className="w-full max-w-[400px]">{children}</div>
      </div>
    </div>
  );
}
