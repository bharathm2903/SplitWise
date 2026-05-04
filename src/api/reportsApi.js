import { apiRequestText } from "@/lib/api/client";

/**
 * @param {Record<string, string|number|boolean|null|undefined>} [filters]
 * Typical Rails query params: `group_id`, `start_date`, `end_date`, `category_id`, `paid_by`, `participant_id`.
 */
export function fetchExpenseSplitsCsv(filters = {}) {
  const query = Object.fromEntries(
    Object.entries(filters).filter(
      ([, v]) => v !== undefined && v !== null && v !== "",
    ),
  );
  return apiRequestText("/reports/expense_splits", {
    accept: "text/csv",
    query: Object.keys(query).length ? query : undefined,
  });
}

export function triggerCsvDownload(csvText, filename = "expense_splits.csv") {
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
