import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchMe } from "@/api/authApi";
import { fetchExpenseSplitsCsv, triggerCsvDownload } from "@/api/reportsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toastApiError } from "@/lib/formErrors";
import { useAuthStore } from "@/stores/authStore";

const EMPTY_CSV_QUERY = {};

export default function HomePage() {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const [csvLoading, setCsvLoading] = useState(false);
  const [csvFilters, setCsvFilters] = useState({
    group_id: "",
    start_date: "",
    end_date: "",
  });

  const { data: me, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: fetchMe,
    enabled: !!token,
  });

  const profile = me ?? user;

  const csvQuery = useMemo(() => {
    const q = {};
    if (csvFilters.group_id?.trim()) {
      const n = Number(csvFilters.group_id.trim());
      if (Number.isFinite(n) && n > 0) q.group_id = n;
    }
    if (csvFilters.start_date?.trim()) q.start_date = csvFilters.start_date.trim();
    if (csvFilters.end_date?.trim()) q.end_date = csvFilters.end_date.trim();
    return Object.keys(q).length ? q : EMPTY_CSV_QUERY;
  }, [csvFilters.group_id, csvFilters.start_date, csvFilters.end_date]);

  async function downloadExpenseSplitsCsv() {
    setCsvLoading(true);
    try {
      const csv = await fetchExpenseSplitsCsv(csvQuery);
      const suffix =
        csvQuery.group_id != null ? `_group_${csvQuery.group_id}` : "";
      triggerCsvDownload(csv, `expense_splits${suffix}.csv`);
      toast.success("CSV downloaded");
    } catch (e) {
      toastApiError(e, toast);
    } finally {
      setCsvLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-gradient-to-b from-white to-zinc-50/80 p-10 shadow-sm">
        <p className="text-sm font-medium uppercase tracking-wider text-[var(--color-brand)]">
          Shared expenses
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
          Track balances without the spreadsheet chaos
        </h1>
        <p className="mt-4 max-w-lg text-lg text-zinc-600">
          Sign in to connect to your Rails API. Groups, expenses, and settlements
          stay in sync—this UI is styled like Splitwise for a familiar feel.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/signup">Get started</Link>
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-zinc-900">Dashboard</h1>
        <p className="mt-2 text-zinc-600">
          {isLoading && "Loading your profile…"}
          {!isLoading && profile && (
            <>
              Signed in as{" "}
              <span className="font-medium text-zinc-900">{profile.name}</span> (
              {profile.email})
            </>
          )}
          {!isLoading && !profile && "Could not load profile. Try refreshing."}
        </p>
        <div className="mt-6 grid max-w-xl gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="home-csv-group">Group id (optional)</Label>
            <Input
              id="home-csv-group"
              type="number"
              min={1}
              step={1}
              placeholder="All groups"
              value={csvFilters.group_id}
              onChange={(e) =>
                setCsvFilters((f) => ({ ...f, group_id: e.target.value }))
              }
            />
          </div>
          <div>
            <Label htmlFor="home-csv-start">Start date</Label>
            <Input
              id="home-csv-start"
              type="date"
              value={csvFilters.start_date}
              onChange={(e) =>
                setCsvFilters((f) => ({ ...f, start_date: e.target.value }))
              }
            />
          </div>
          <div>
            <Label htmlFor="home-csv-end">End date</Label>
            <Input
              id="home-csv-end"
              type="date"
              value={csvFilters.end_date}
              onChange={(e) =>
                setCsvFilters((f) => ({ ...f, end_date: e.target.value }))
              }
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/groups">View your groups</Link>
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={csvLoading}
            onClick={() => void downloadExpenseSplitsCsv()}
          >
            {csvLoading ? "Preparing CSV…" : "Download expense splits (CSV)"}
          </Button>
        </div>
        <p className="mt-3 text-xs text-zinc-500">
          <code className="text-[11px]">GET /reports/expense_splits</code> with query params
          when set; same Bearer token as the rest of the app.
        </p>
      </div>
    </div>
  );
}
