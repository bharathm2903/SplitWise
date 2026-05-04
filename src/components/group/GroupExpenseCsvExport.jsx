import { useState } from "react";
import { toast } from "sonner";
import { fetchExpenseSplitsCsv, triggerCsvDownload } from "@/api/reportsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toastApiError } from "@/lib/formErrors";

/**
 * @param {object} props
 * @param {number} props.groupId
 * @param {{ start_date: string; end_date: string; category_id: string; paid_by: string; participant_id: string }} props.filters
 * @param {(field: string, value: string) => void} props.onFilterChange
 * @param {() => void} props.onClearFilters
 * @param {number[]} props.memberIds
 * @param {{ id?: number; name?: string }[]} props.categories
 */
export function GroupExpenseCsvExport({
  groupId,
  filters,
  onFilterChange,
  onClearFilters,
  memberIds,
  categories,
}) {
  const [loading, setLoading] = useState(false);

  async function download() {
    if (!Number.isFinite(groupId)) return;
    setLoading(true);
    try {
      const q = { group_id: groupId };
      if (filters.start_date?.trim()) q.start_date = filters.start_date.trim();
      if (filters.end_date?.trim()) q.end_date = filters.end_date.trim();
      if (filters.category_id) q.category_id = Number(filters.category_id);
      if (filters.paid_by) q.paid_by = Number(filters.paid_by);
      if (filters.participant_id) q.participant_id = Number(filters.participant_id);
      const csv = await fetchExpenseSplitsCsv(q);
      triggerCsvDownload(csv, `expense_splits_group_${groupId}.csv`);
      toast.success("CSV downloaded");
    } catch (e) {
      toastApiError(e, toast);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mb-6 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-zinc-900">Export expense splits (CSV)</h3>
      <p className="mt-1 text-xs text-zinc-500">
        Same filters as the list below. Sent as query params on{" "}
        <code className="text-[10px]">GET /reports/expense_splits</code> (plus{" "}
        <code className="text-[10px]">group_id</code> for this group).
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <Label htmlFor="csv-start">Start date</Label>
          <Input
            id="csv-start"
            type="date"
            value={filters.start_date}
            onChange={(e) => onFilterChange("start_date", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="csv-end">End date</Label>
          <Input
            id="csv-end"
            type="date"
            value={filters.end_date}
            onChange={(e) => onFilterChange("end_date", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="csv-category">Category</Label>
          <select
            id="csv-category"
            className="flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
            value={filters.category_id}
            onChange={(e) => onFilterChange("category_id", e.target.value)}
          >
            <option value="">Any</option>
            {(categories ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name ?? `Category #${c.id}`}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="csv-paid-by">Paid by</Label>
          <select
            id="csv-paid-by"
            className="flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
            value={filters.paid_by}
            onChange={(e) => onFilterChange("paid_by", e.target.value)}
          >
            <option value="">Any</option>
            {memberIds.map((uid) => (
              <option key={uid} value={uid}>
                User #{uid}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="csv-participant">Participant</Label>
          <select
            id="csv-participant"
            className="flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
            value={filters.participant_id}
            onChange={(e) => onFilterChange("participant_id", e.target.value)}
          >
            <option value="">Any</option>
            {memberIds.map((uid) => (
              <option key={uid} value={uid}>
                User #{uid}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" disabled={loading} onClick={() => void download()}>
          {loading ? "Preparing…" : "Download CSV"}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={onClearFilters}>
          Clear filters
        </Button>
      </div>
    </section>
  );
}
