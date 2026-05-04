import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  createBatchSettlements,
  createExpenseSettlement,
  createSettlement,
  deleteSettlement,
  listSettlements,
} from "@/api/settlementsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toastApiError } from "@/lib/formErrors";
import {
  netsFromBalanceRows,
  suggestSettlementsFromNets,
} from "@/lib/settlementSuggestions";

const PAYMENT_MODES = ["cash", "card", "bank_transfer", "venmo", "other"];
const STATUSES = ["completed", "pending"];

function emptyBatchRow() {
  return {
    payer_id: "",
    receiver_id: "",
    amount: "",
    status: "completed",
    payment_mode: "cash",
    notes: "",
    expense_id: "",
  };
}

function invalidateGroupMoney(queryClient, groupId) {
  queryClient.invalidateQueries({ queryKey: ["group", groupId, "settlements"] });
  queryClient.invalidateQueries({ queryKey: ["group", groupId, "balances"] });
  queryClient.invalidateQueries({ queryKey: ["group", groupId, "expenses"] });
}

/**
 * @param {object} props
 * @param {number} props.groupId
 * @param {number[]} props.memberIds
 * @param {object[]} props.balanceRowsSimplified
 * @param {object[]} props.balanceRowsRaw
 * @param {{ id?: number; title?: string }[]} props.expenses
 */
export function GroupSettlementsTab({
  groupId,
  memberIds,
  balanceRowsSimplified,
  balanceRowsRaw,
  expenses,
}) {
  const queryClient = useQueryClient();

  const settlementsQuery = useQuery({
    queryKey: ["group", groupId, "settlements"],
    queryFn: () => listSettlements(groupId),
    enabled: Number.isFinite(groupId),
  });

  const [single, setSingle] = useState({
    payer_id: "",
    receiver_id: "",
    amount: "",
    status: "completed",
    payment_mode: "cash",
    transaction_ref: "",
    notes: "",
    expense_id: "",
  });

  const [expenseScoped, setExpenseScoped] = useState({
    expense_id: "",
    payer_id: "",
    receiver_id: "",
    amount: "",
    status: "completed",
    payment_mode: "cash",
    notes: "",
  });

  const [batchRows, setBatchRows] = useState(() => [emptyBatchRow()]);

  const suggestFromRows = useCallback((rows) => {
    const nets = netsFromBalanceRows(rows);
    return suggestSettlementsFromNets(nets);
  }, []);

  const loadSuggestion = useCallback(
    (rows, label) => {
      const lines = suggestFromRows(rows);
      if (!lines.length) {
        toast.message(`No payment lines suggested (${label}). Check balance fields on the API.`);
        return;
      }
      setBatchRows(
        lines.map((l) => ({
          payer_id: String(l.payer_id),
          receiver_id: String(l.receiver_id),
          amount: l.amount,
          status: l.status,
          payment_mode: l.payment_mode,
          notes: l.notes,
          expense_id: "",
        })),
      );
      toast.success(`Loaded ${lines.length} suggested line(s) from ${label}.`);
    },
    [suggestFromRows],
  );

  const createOneMut = useMutation({
    mutationFn: () => {
      const settlement = {
        group_id: groupId,
        payer_id: Number(single.payer_id),
        receiver_id: Number(single.receiver_id),
        amount: String(single.amount).trim(),
        status: single.status,
        payment_mode: single.payment_mode,
        notes: single.notes?.trim() || undefined,
      };
      if (single.transaction_ref?.trim())
        settlement.transaction_ref = single.transaction_ref.trim();
      if (single.expense_id) settlement.expense_id = Number(single.expense_id);
      return createSettlement({ settlement });
    },
    onSuccess: () => {
      invalidateGroupMoney(queryClient, groupId);
      toast.success("Settlement recorded");
      setSingle((s) => ({
        ...s,
        amount: "",
        transaction_ref: "",
        notes: "",
        expense_id: "",
      }));
    },
    onError: (e) => toastApiError(e, toast),
  });

  const createExpenseMut = useMutation({
    mutationFn: () => {
      const eid = Number(expenseScoped.expense_id);
      const settlement = {
        payer_id: Number(expenseScoped.payer_id),
        receiver_id: Number(expenseScoped.receiver_id),
        amount: String(expenseScoped.amount).trim(),
        status: expenseScoped.status,
        payment_mode: expenseScoped.payment_mode,
        notes: expenseScoped.notes?.trim() || undefined,
      };
      return createExpenseSettlement(eid, { settlement });
    },
    onSuccess: () => {
      invalidateGroupMoney(queryClient, groupId);
      toast.success("Expense settlement recorded");
      setExpenseScoped((s) => ({
        ...s,
        amount: "",
        notes: "",
      }));
    },
    onError: (e) => toastApiError(e, toast),
  });

  const batchMut = useMutation({
    mutationFn: (lines) =>
      createBatchSettlements({
        group_id: groupId,
        settlements: lines,
      }),
    onSuccess: () => {
      invalidateGroupMoney(queryClient, groupId);
      toast.success("Batch settlements submitted");
      setBatchRows([emptyBatchRow()]);
    },
    onError: (e) => toastApiError(e, toast),
  });

  const deleteMut = useMutation({
    mutationFn: (sid) => deleteSettlement(sid),
    onSuccess: () => {
      invalidateGroupMoney(queryClient, groupId);
      toast.success("Settlement removed");
    },
    onError: (e) => toastApiError(e, toast),
  });

  function submitBatch() {
    const lines = [];
    for (const r of batchRows) {
      const payer = Number(r.payer_id);
      const recv = Number(r.receiver_id);
      const amt = String(r.amount ?? "").trim();
      if (!Number.isFinite(payer) || !Number.isFinite(recv) || payer === recv || !amt) {
        continue;
      }
      const line = {
        payer_id: payer,
        receiver_id: recv,
        amount: amt,
        status: r.status || "completed",
        payment_mode: r.payment_mode || "cash",
      };
      if (r.notes?.trim()) line.notes = r.notes.trim();
      if (r.expense_id) {
        const eid = Number(r.expense_id);
        if (Number.isFinite(eid)) line.expense_id = eid;
      }
      lines.push(line);
    }
    if (!lines.length) {
      toast.error("Add at least one valid row (payer ≠ receiver, amount set).");
      return;
    }
    batchMut.mutate(lines);
  }

  const memberOptions = useMemo(
    () =>
      memberIds.map((uid) => (
        <option key={uid} value={uid}>
          User #{uid}
        </option>
      )),
    [memberIds],
  );

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-zinc-900">Recorded settlements</h3>
        <p className="mt-1 text-xs text-zinc-500">
          <code className="text-[10px]">GET /settlements?group_id=…</code>
        </p>
        {settlementsQuery.isLoading && (
          <div className="mt-3 h-24 animate-pulse rounded-lg bg-zinc-100" />
        )}
        {settlementsQuery.isError && (
          <p className="mt-2 text-sm text-red-600">Could not load settlements.</p>
        )}
        {(settlementsQuery.data?.length ?? 0) === 0 && !settlementsQuery.isLoading && (
          <p className="mt-3 text-sm text-zinc-500">No settlements yet for this group.</p>
        )}
        {(settlementsQuery.data?.length ?? 0) > 0 && (
          <ul className="mt-3 divide-y divide-zinc-100 rounded-lg border border-zinc-100">
            {settlementsQuery.data.map((s) => (
              <li
                key={s.id ?? `${s.payer_id}-${s.receiver_id}-${s.amount}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-medium text-zinc-900">#{s.payer_id}</span>
                  <span className="text-zinc-500"> → </span>
                  <span className="font-medium text-zinc-900">#{s.receiver_id}</span>
                  <span className="ml-2 text-zinc-600">
                    {s.amount} {s.currency ?? ""}
                  </span>
                  {s.status ? (
                    <span className="ml-2 text-xs text-zinc-400">{s.status}</span>
                  ) : null}
                  {s.payment_mode ? (
                    <span className="ml-1 text-xs text-zinc-400">· {s.payment_mode}</span>
                  ) : null}
                </span>
                {s.id != null && (
                  <button
                    type="button"
                    className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                    disabled={deleteMut.isPending}
                    onClick={() => {
                      if (window.confirm("Delete this settlement?")) deleteMut.mutate(s.id);
                    }}
                  >
                    Delete
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5">
        <h3 className="text-sm font-semibold text-zinc-900">Individual (group)</h3>
        <p className="mt-1 text-xs text-zinc-500">
          <code className="text-[10px]">POST /settlements</code> with{" "}
          <code className="text-[10px]">settlement.group_id</code> set to this group.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label>Payer</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={single.payer_id}
              onChange={(e) => setSingle((s) => ({ ...s, payer_id: e.target.value }))}
            >
              <option value="">Select…</option>
              {memberOptions}
            </select>
          </div>
          <div>
            <Label>Receiver</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={single.receiver_id}
              onChange={(e) => setSingle((s) => ({ ...s, receiver_id: e.target.value }))}
            >
              <option value="">Select…</option>
              {memberOptions}
            </select>
          </div>
          <div>
            <Label>Amount</Label>
            <Input
              className="mt-1"
              placeholder="5.00"
              value={single.amount}
              onChange={(e) => setSingle((s) => ({ ...s, amount: e.target.value }))}
            />
          </div>
          <div>
            <Label>Status</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={single.status}
              onChange={(e) => setSingle((s) => ({ ...s, status: e.target.value }))}
            >
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Payment mode</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={single.payment_mode}
              onChange={(e) => setSingle((s) => ({ ...s, payment_mode: e.target.value }))}
            >
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Transaction ref (optional)</Label>
            <Input
              className="mt-1"
              value={single.transaction_ref}
              onChange={(e) => setSingle((s) => ({ ...s, transaction_ref: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Notes (optional)</Label>
            <Input
              className="mt-1"
              value={single.notes}
              onChange={(e) => setSingle((s) => ({ ...s, notes: e.target.value }))}
            />
          </div>
          <div>
            <Label>Link expense (optional)</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={single.expense_id}
              onChange={(e) => setSingle((s) => ({ ...s, expense_id: e.target.value }))}
            >
              <option value="">None</option>
              {(expenses ?? []).map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title ?? `Expense #${ex.id}`}
                </option>
              ))}
            </select>
          </div>
        </div>
        <Button
          type="button"
          className="mt-4"
          disabled={createOneMut.isPending}
          onClick={() => {
            if (!single.payer_id || !single.receiver_id || !single.amount?.trim()) {
              toast.error("Choose payer, receiver, and amount.");
              return;
            }
            if (single.payer_id === single.receiver_id) {
              toast.error("Payer and receiver must differ.");
              return;
            }
            createOneMut.mutate();
          }}
        >
          {createOneMut.isPending ? "Saving…" : "Record settlement"}
        </Button>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-zinc-900">Individual (one expense)</h3>
        <p className="mt-1 text-xs text-zinc-500">
          <code className="text-[10px]">POST /expenses/:id/settlement</code> — group comes from
          the expense.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <Label>Expense</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={expenseScoped.expense_id}
              onChange={(e) =>
                setExpenseScoped((s) => ({ ...s, expense_id: e.target.value }))
              }
            >
              <option value="">Select expense…</option>
              {(expenses ?? []).map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title ?? `Expense #${ex.id}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Payer</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={expenseScoped.payer_id}
              onChange={(e) =>
                setExpenseScoped((s) => ({ ...s, payer_id: e.target.value }))
              }
            >
              <option value="">Select…</option>
              {memberOptions}
            </select>
          </div>
          <div>
            <Label>Receiver</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={expenseScoped.receiver_id}
              onChange={(e) =>
                setExpenseScoped((s) => ({ ...s, receiver_id: e.target.value }))
              }
            >
              <option value="">Select…</option>
              {memberOptions}
            </select>
          </div>
          <div>
            <Label>Amount</Label>
            <Input
              className="mt-1"
              placeholder="5.00"
              value={expenseScoped.amount}
              onChange={(e) =>
                setExpenseScoped((s) => ({ ...s, amount: e.target.value }))
              }
            />
          </div>
          <div>
            <Label>Status</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={expenseScoped.status}
              onChange={(e) =>
                setExpenseScoped((s) => ({ ...s, status: e.target.value }))
              }
            >
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Payment mode</Label>
            <select
              className="mt-1 flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm"
              value={expenseScoped.payment_mode}
              onChange={(e) =>
                setExpenseScoped((s) => ({ ...s, payment_mode: e.target.value }))
              }
            >
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Label>Notes</Label>
            <Input
              className="mt-1"
              value={expenseScoped.notes}
              onChange={(e) =>
                setExpenseScoped((s) => ({ ...s, notes: e.target.value }))
              }
            />
          </div>
        </div>
        <Button
          type="button"
          className="mt-4"
          disabled={createExpenseMut.isPending}
          onClick={() => {
            if (
              !expenseScoped.expense_id ||
              !expenseScoped.payer_id ||
              !expenseScoped.receiver_id ||
              !expenseScoped.amount?.trim()
            ) {
              toast.error("Choose expense, payer, receiver, and amount.");
              return;
            }
            if (expenseScoped.payer_id === expenseScoped.receiver_id) {
              toast.error("Payer and receiver must differ.");
              return;
            }
            createExpenseMut.mutate();
          }}
        >
          {createExpenseMut.isPending ? "Saving…" : "Record expense settlement"}
        </Button>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5">
        <h3 className="text-sm font-semibold text-zinc-900">Batch & complete settle</h3>
        <p className="mt-1 text-xs text-zinc-500">
          <code className="text-[10px]">POST /settlements/batch</code> — build multiple payer →
          receiver lines. Use suggestions from balance rows (greedy), then edit or submit.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => loadSuggestion(balanceRowsSimplified ?? [], "simplified balances")}
          >
            Suggest from simplified balances
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => loadSuggestion(balanceRowsRaw ?? [], "full balances")}
          >
            Suggest from full balances
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => setBatchRows([emptyBatchRow()])}>
            Clear rows
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setBatchRows((rows) => [...rows, emptyBatchRow()])}
          >
            Add row
          </Button>
        </div>

        <div className="mt-4 space-y-3 overflow-x-auto">
          {batchRows.map((row, idx) => (
            <div
              key={idx}
              className="grid min-w-[720px] grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.7fr)_minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_auto] items-end gap-2 rounded-lg border border-zinc-200 bg-white p-2 text-xs"
            >
              <div>
                <Label className="text-[10px]">Payer</Label>
                <select
                  className="mt-0.5 flex h-9 w-full rounded-lg border border-zinc-300 bg-white px-2 text-xs"
                  value={row.payer_id}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBatchRows((rs) =>
                      rs.map((r, i) => (i === idx ? { ...r, payer_id: v } : r)),
                    );
                  }}
                >
                  <option value="">—</option>
                  {memberOptions}
                </select>
              </div>
              <div>
                <Label className="text-[10px]">Receiver</Label>
                <select
                  className="mt-0.5 flex h-9 w-full rounded-lg border border-zinc-300 bg-white px-2 text-xs"
                  value={row.receiver_id}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBatchRows((rs) =>
                      rs.map((r, i) => (i === idx ? { ...r, receiver_id: v } : r)),
                    );
                  }}
                >
                  <option value="">—</option>
                  {memberOptions}
                </select>
              </div>
              <div>
                <Label className="text-[10px]">Amount</Label>
                <Input
                  className="mt-0.5 h-9 text-xs"
                  value={row.amount}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBatchRows((rs) =>
                      rs.map((r, i) => (i === idx ? { ...r, amount: v } : r)),
                    );
                  }}
                />
              </div>
              <div>
                <Label className="text-[10px]">Status</Label>
                <select
                  className="mt-0.5 flex h-9 w-full rounded-lg border border-zinc-300 bg-white px-2 text-xs"
                  value={row.status}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBatchRows((rs) =>
                      rs.map((r, i) => (i === idx ? { ...r, status: v } : r)),
                    );
                  }}
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-[10px]">Mode</Label>
                <select
                  className="mt-0.5 flex h-9 w-full rounded-lg border border-zinc-300 bg-white px-2 text-xs"
                  value={row.payment_mode}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBatchRows((rs) =>
                      rs.map((r, i) => (i === idx ? { ...r, payment_mode: v } : r)),
                    );
                  }}
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-[10px]">Expense id</Label>
                <Input
                  className="mt-0.5 h-9 text-xs"
                  placeholder="opt"
                  value={row.expense_id}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBatchRows((rs) =>
                      rs.map((r, i) => (i === idx ? { ...r, expense_id: v } : r)),
                    );
                  }}
                />
              </div>
              <div>
                <Label className="text-[10px]">Notes</Label>
                <Input
                  className="mt-0.5 h-9 text-xs"
                  placeholder="optional"
                  value={row.notes}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBatchRows((rs) =>
                      rs.map((r, i) => (i === idx ? { ...r, notes: v } : r)),
                    );
                  }}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-9 shrink-0 px-2"
                onClick={() =>
                  setBatchRows((rs) => (rs.length > 1 ? rs.filter((_, i) => i !== idx) : rs))
                }
              >
                ×
              </Button>
            </div>
          ))}
        </div>

        <Button
          type="button"
          className="mt-4"
          disabled={batchMut.isPending}
          onClick={() => submitBatch()}
        >
          {batchMut.isPending ? "Submitting batch…" : "Submit batch settlements"}
        </Button>
      </section>
    </div>
  );
}
