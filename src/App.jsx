import { useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { getHealth } from "@/lib/api/client";
import { AuthProvider } from "@/providers/AuthProvider";
import { RequireAuth } from "@/components/routing/RequireAuth.jsx";
import HomePage from "@/pages/HomePage.jsx";
import LoginPage from "@/pages/LoginPage.jsx";
import SignupPage from "@/pages/SignupPage.jsx";
import GroupsListPage from "@/pages/GroupsListPage.jsx";
import CreateGroupPage from "@/pages/CreateGroupPage.jsx";
import GroupDetailPage from "@/pages/GroupDetailPage.jsx";
import NewExpensePage from "@/pages/NewExpensePage.jsx";
import { useAuthStore } from "@/stores/authStore";

function AppShell({ children }) {
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
  const logoutStore = useAuthStore((s) => s.logout);
  const location = useLocation();

  function handleLogout() {
    logoutStore();
    queryClient.removeQueries({ queryKey: ["me"] });
  }
  const isAuthRoute =
    location.pathname === "/login" || location.pathname === "/signup";

  return (
    <div className="min-h-screen">
      {!isAuthRoute && (
        <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
            <Link
              to="/"
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-900"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-lg text-sm text-white shadow-sm"
                style={{
                  background:
                    "linear-gradient(135deg, var(--color-brand), var(--color-brand-dark))",
                }}
              >
                S
              </span>
              Split
            </Link>
            <nav className="flex items-center gap-2 sm:gap-3 text-sm">
              {token ? (
                <>
                  <Link
                    to="/groups"
                    className="rounded-lg px-3 py-2 font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
                  >
                    Groups
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg px-3 py-2 font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="rounded-lg px-3 py-2 font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    className="rounded-xl bg-[var(--color-brand)] px-4 py-2 font-medium text-white shadow-sm transition hover:bg-[var(--color-brand-dark)]"
                  >
                    Sign up
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>
      )}
      <main
        className={isAuthRoute ? undefined : "mx-auto max-w-4xl px-4 py-8 sm:py-10"}
      >
        {children}
      </main>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    getHealth().catch(() => {});
  }, []);

  return (
    <AuthProvider>
      <AppShell>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/" element={<HomePage />} />
          <Route element={<RequireAuth />}>
            <Route path="/groups" element={<GroupsListPage />} />
            <Route path="/groups/new" element={<CreateGroupPage />} />
            <Route path="/groups/:groupId" element={<GroupDetailPage />} />
            <Route
              path="/groups/:groupId/expenses/new"
              element={<NewExpensePage />}
            />
          </Route>
        </Routes>
      </AppShell>
    </AuthProvider>
  );
}
