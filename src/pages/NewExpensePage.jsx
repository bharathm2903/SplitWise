import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchGroupBalances } from "@/api/groupsApi";
import { listCategories } from "@/api/categoriesApi";
import { createExpense } from "@/api/expensesApi";
import { NumericStepper } from "@/components/expense/NumericStepper.jsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/errors";
import { buildEqualSplitRows, buildSplitsFromPercents } from "@/lib/expensePayload";
import { applyFieldErrors, toastApiError } from "@/lib/formErrors";
import {
  isEqualSplit,
  isExactSplit,
  isPercentageSplit,
  normalizeSplitType,
} from "@/lib/splitTypes";
import { createExpenseSchema } from "@/schemas/expense";
import { CURRENCY_CODES, SPLIT_TYPES } from "@/constants/domain";

export default function NewExpensePage() {
  const { groupId } = useParams();
  const id = Number(groupId);

  if (!Number.isFinite(id)) {
    return <p className="text-red-600">Invalid group.</p>;
  }

  return <NewExpenseForm key={String(groupId)} groupId={id} />;
}

function NewExpenseForm({ groupId: id }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [excludedIds, setExcludedIds] = useState(() => new Set());
  const splitInitSig = useRef("");

  const balancesQuery = useQuery({
    queryKey: ["group", id, "balances", { simplified: false }],
    queryFn: () => fetchGroupBalances(id, false),
    enabled: Number.isFinite(id),
  });

  const categoriesQuery = useQuery({
    queryKey: ["categories", id],
    queryFn: () => listCategories(id),
    enabled: Number.isFinite(id),
  });

  const memberUserIds = useMemo(() => {
    const rows = balancesQuery.data ?? [];
    const ids = new Set();
    for (const r of rows) {
      if (r.user_id != null) ids.add(Number(r.user_id));
      else if (r.user?.id != null) ids.add(Number(r.user.id));
    }
    return [...ids].sort((a, b) => a - b);
  }, [balancesQuery.data]);

  const memberKey = memberUserIds.join(",");

  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createExpenseSchema),
    defaultValues: {
      title: "",
      amount: "",
      currency: "USD",
      group_id: id,
      paid_by_id: "",
      split_type: SPLIT_TYPES[0]?.value ?? "equal",
      category_id: "",
      expense_date: new Date().toISOString().slice(0, 10),
      splits: [],
    },
  });

  const splitType = useWatch({ control, name: "split_type" });
  const amountWatch = useWatch({ control, name: "amount" });
  const paidByIdWatch = useWatch({ control, name: "paid_by_id" });
  const mode = normalizeSplitType(splitType);

  const payerNum = paidByIdWatch ? Number(paidByIdWatch) : NaN;

  const splitsWatch = useWatch({ control, name: "splits" });

  const { fields, replace } = useFieldArray({ control, name: "splits" });

  useEffect(() => {
    const sig = `${mode}:${memberKey}`;
    if (!memberKey.length) return;
    if (sig === splitInitSig.current) return;
    splitInitSig.current = sig;

    if (mode === "percentage") {
      const n = memberUserIds.length;
      const p = (100 / n).toFixed(2);
      replace(
        memberUserIds.map((uid) => ({
          user_id: uid,
          percent: p,
          amount: "",
        })),
      );
    } else if (mode === "exact") {
      replace(
        memberUserIds.map((uid) => ({
          user_id: uid,
          amount: "",
          percent: "",
        })),
      );
    } else {
      replace([]);
    }
  }, [mode, memberKey, memberUserIds, replace]);

  const percentRunningTotal = useMemo(() => {
    if (!Array.isArray(splitsWatch)) return 0;
    return splitsWatch.reduce((acc, row) => {
      const p = Number.parseFloat(
        String(row?.percent ?? "").replace(",", ".").trim(),
      );
      return acc + (Number.isFinite(p) ? p : 0);
    }, 0);
  }, [splitsWatch]);

  const exactRunningTotal = useMemo(() => {
    if (!Array.isArray(splitsWatch)) return 0;
    return splitsWatch.reduce((acc, row) => {
      const a = Number.parseFloat(
        String(row?.amount ?? "").replace(",", ".").trim(),
      );
      return acc + (Number.isFinite(a) ? a : 0);
    }, 0);
  }, [splitsWatch]);

  const createMut = useMutation({
    mutationFn: (payload) => createExpense(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["group", id, "expenses"] });
      queryClient.invalidateQueries({ queryKey: ["group", id, "balances"] });
      queryClient.invalidateQueries({ queryKey: ["group", id, "settlements"] });
      toast.success("Expense created");
      navigate(`/groups/${id}?tab=expenses`);
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        applyFieldErrors(setError, err.fieldErrors);
        const hasFields =
          err.fieldErrors && Object.keys(err.fieldErrors).length > 0;
        if (hasFields) {
          toast.error(err.message, { duration: 6000 });
        } else {
          toastApiError(err, toast);
        }
        return;
      }
      toastApiError(err, toast);
    },
  });

  function toggleUser(uid) {
    if (Number.isFinite(payerNum) && uid === payerNum) return;
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }

  function activeParticipantIds() {
    return memberUserIds.filter((uid) => {
      if (Number.isFinite(payerNum) && uid === payerNum) return true;
      return !excludedIds.has(uid);
    });
  }

  function applyEqualSplits() {
    const amt = getValues("amount");
    let ids = activeParticipantIds();
    if (Number.isFinite(payerNum) && payerNum > 0 && !ids.includes(payerNum)) {
      ids = [...ids, payerNum].sort((a, b) => a - b);
    }
    if (!amt || ids.length === 0) {
      toast.error("Enter an amount and keep at least one participant selected.");
      return;
    }
    replace(buildEqualSplitRows(amt, ids));
    toast.message("Equal split applied.");
  }

  function distributeExactEvenly() {
    const amt = getValues("amount");
    if (!amt || !memberUserIds.length) {
      toast.error("Enter an amount and ensure members are loaded.");
      return;
    }
    replace(buildEqualSplitRows(amt, memberUserIds));
    toast.message("Split total evenly across everyone.");
  }

  function onSubmit(values) {
    const modeSubmit = normalizeSplitType(values.split_type);
    let apiSplits;

    try {
      if (modeSubmit === "percentage") {
        const rows = values.splits.map((s) => ({
          user_id: Number(s.user_id),
          percent: Number.parseFloat(
            String(s.percent ?? "").replace(",", ".").trim(),
          ),
        }));
        apiSplits = buildSplitsFromPercents(values.amount, rows);
      } else {
        apiSplits = values.splits.map((s) => ({
          user_id: Number(s.user_id),
          amount: String(s.amount).replace(",", ".").trim(),
        }));
      }
    } catch (e) {
      if (e?.message === "PERCENT_SUM_MISMATCH") {
        setError("splits", {
          type: "manual",
          message: `Percentages must total 100% before saving. (Got ${e.sumPercent?.toFixed?.(2) ?? "?"}%)`,
        });
        toast.error("Percentages do not add to 100%.");
        return;
      }
      throw e;
    }

    const expense = {
      title: values.title.trim(),
      amount: String(values.amount).trim(),
      currency: values.currency,
      group_id: id,
      paid_by_id: Number(values.paid_by_id),
      split_type: values.split_type,
      category_id: Number(values.category_id),
      expense_date: values.expense_date,
      splits: apiSplits,
    };
    createMut.mutate({ expense });
  }

  const totalNum = Number.parseFloat(String(amountWatch ?? "").replace(",", "."));

  return (
    <div className="mx-auto max-w-lg">
      <Link
        to={`/groups/${id}`}
        className="text-sm font-medium text-[var(--color-brand)] hover:underline"
      >
        ← Back to group
      </Link>
      <h1 className="mt-4 text-2xl font-bold text-zinc-900">New expense</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Choose how to split, then use + / − like Google Pay. We validate totals
        before sending to <code className="text-xs">POST /expenses</code>.
      </p>

      <form
        className="mt-6 space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        {errors.root?.message && (
          <p className="text-sm text-red-600" role="alert">
            {errors.root.message}
          </p>
        )}

        <div>
          <Label htmlFor="exp-title">Title</Label>
          <Input id="exp-title" {...register("title")} />
          {errors.title && (
            <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="exp-amount">Total amount</Label>
            <Input id="exp-amount" {...register("amount")} placeholder="48.50" />
            {errors.amount && (
              <p className="mt-1 text-sm text-red-600">{errors.amount.message}</p>
            )}
          </div>
          <div>
            <Label htmlFor="exp-currency">Currency</Label>
            <select
              id="exp-currency"
              className="flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
              {...register("currency")}
            >
              {CURRENCY_CODES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <Label htmlFor="exp-date">Date</Label>
          <Input id="exp-date" type="date" {...register("expense_date")} />
          {errors.expense_date && (
            <p className="mt-1 text-sm text-red-600">
              {errors.expense_date.message}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="exp-category">Category</Label>
          <select
            id="exp-category"
            className="flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
            {...register("category_id")}
          >
            <option value="">Select…</option>
            {(categoriesQuery.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {errors.category_id && (
            <p className="mt-1 text-sm text-red-600">
              {errors.category_id.message}
            </p>
          )}
          {(categoriesQuery.data?.length ?? 0) === 0 && !categoriesQuery.isLoading && (
            <p className="mt-2 text-xs text-amber-700">
              Create a category on the group first.
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="exp-paid-by">Paid by</Label>
          <select
            id="exp-paid-by"
            className="flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
            {...register("paid_by_id")}
          >
            <option value="">Select member…</option>
            {memberUserIds.map((uid) => (
              <option key={uid} value={uid}>
                User #{uid}
              </option>
            ))}
          </select>
          {errors.paid_by_id && (
            <p className="mt-1 text-sm text-red-600">
              {errors.paid_by_id.message}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="exp-split-type">Split type</Label>
          <select
            id="exp-split-type"
            className="flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
            {...register("split_type")}
          >
            {SPLIT_TYPES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {isEqualSplit(splitType) && (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="mb-0">Participants (equal)</Label>
              <Button type="button" variant="secondary" size="sm" onClick={applyEqualSplits}>
                Fill equal splits
              </Button>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Uncheck to exclude someone from the equal split. The payer (Paid by) is
              always included.
            </p>
            {balancesQuery.isLoading && (
              <p className="mt-2 text-xs text-zinc-500">Loading members…</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {memberUserIds.map((uid) => {
                const isPayer = Number.isFinite(payerNum) && uid === payerNum;
                return (
                  <label
                    key={uid}
                    className={`flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm ${
                      isPayer ? "cursor-default opacity-90" : "cursor-pointer"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={isPayer}
                      checked={isPayer || !excludedIds.has(uid)}
                      onChange={() => toggleUser(uid)}
                    />
                    #{uid}
                    {isPayer ? (
                      <span className="text-xs font-medium text-zinc-500">payer</span>
                    ) : null}
                  </label>
                );
              })}
            </div>
            {(errors.splits?.root?.message ?? errors.splits?.message) && (
              <p className="mt-2 text-sm text-red-600" role="alert">
                {errors.splits?.root?.message ?? errors.splits?.message}
              </p>
            )}
          </div>
        )}

        {isPercentageSplit(splitType) && fields.length > 0 && (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-4">
            <Label className="mb-2 block">Each person’s share (%)</Label>
            <p className="mb-3 text-xs text-zinc-500">
              Use − / + to adjust. All percentages must add to{" "}
              <strong>100%</strong> (we convert to exact cents for the API).
            </p>
            <ul className="space-y-3">
              {fields.map((field, index) => (
                <li
                  key={field.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2"
                >
                  <input
                    type="hidden"
                    {...register(`splits.${index}.user_id`)}
                    defaultValue={field.user_id}
                  />
                  <span className="text-sm font-medium text-zinc-800">
                    User #{field.user_id}
                  </span>
                  <NumericStepper
                    value={splitsWatch?.[index]?.percent ?? ""}
                    onChange={(v) =>
                      setValue(`splits.${index}.percent`, v, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                    step={1}
                    min={0}
                    max={100}
                    decimals={2}
                    suffix="%"
                    error={errors.splits?.[index]?.percent?.message}
                    aria-label={`Percent for user ${field.user_id}`}
                  />
                  {Number.isFinite(totalNum) && totalNum > 0 ? (
                    <span className="w-full text-right text-xs text-zinc-500 sm:w-auto">
                      ≈{" "}
                      {(
                        (totalNum *
                          (Number.parseFloat(
                            String(splitsWatch?.[index]?.percent ?? "")
                              .replace(",", ".")
                              .trim(),
                          ) || 0)) /
                        100
                      ).toFixed(2)}{" "}
                      of total
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            <p
              className={`mt-3 text-sm font-medium ${
                Math.abs(percentRunningTotal - 100) <= 0.02
                  ? "text-emerald-700"
                  : "text-red-600"
              }`}
            >
              Percent total: {percentRunningTotal.toFixed(2)}%
              {Math.abs(percentRunningTotal - 100) > 0.02
                ? ` — must be 100% (off by ${(percentRunningTotal - 100).toFixed(2)}%)`
                : " ✓"}
            </p>
            {(errors.splits?.root?.message ?? errors.splits?.message) && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {errors.splits?.root?.message ?? errors.splits?.message}
              </p>
            )}
          </div>
        )}

        {isExactSplit(splitType) && fields.length > 0 && (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <Label className="mb-0">Exact amount per person</Label>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={distributeExactEvenly}
              >
                Split total evenly
              </Button>
            </div>
            <p className="mb-3 text-xs text-zinc-500">
              Amounts must add up to the expense total above (cent-accurate).
            </p>
            <ul className="space-y-3">
              {fields.map((field, index) => (
                <li
                  key={field.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2"
                >
                  <input
                    type="hidden"
                    {...register(`splits.${index}.user_id`)}
                    defaultValue={field.user_id}
                  />
                  <span className="text-sm font-medium text-zinc-800">
                    User #{field.user_id}
                  </span>
                  <NumericStepper
                    value={splitsWatch?.[index]?.amount ?? ""}
                    onChange={(v) =>
                      setValue(`splits.${index}.amount`, v, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                    step={0.01}
                    min={0.01}
                    max={Number.isFinite(totalNum) && totalNum > 0 ? totalNum : null}
                    decimals={2}
                    error={errors.splits?.[index]?.amount?.message}
                    aria-label={`Amount for user ${field.user_id}`}
                  />
                </li>
              ))}
            </ul>
            <p
              className={`mt-3 text-sm font-medium ${
                Number.isFinite(totalNum) &&
                Math.abs(Math.round(exactRunningTotal * 100) - Math.round(totalNum * 100)) <=
                  0
                  ? "text-emerald-700"
                  : "text-red-600"
              }`}
            >
              Amounts total: {exactRunningTotal.toFixed(2)}
              {Number.isFinite(totalNum)
                ? ` / ${totalNum.toFixed(2)} required`
                : ""}
              {Number.isFinite(totalNum) &&
              Math.abs(
                Math.round(exactRunningTotal * 100) - Math.round(totalNum * 100),
              ) > 0
                ? ` — mismatch of ${(exactRunningTotal - totalNum).toFixed(2)}`
                : " ✓"}
            </p>
            {(errors.splits?.root?.message ?? errors.splits?.message) && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {errors.splits?.root?.message ?? errors.splits?.message}
              </p>
            )}
          </div>
        )}

        <input type="hidden" {...register("group_id")} />

        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={createMut.isPending}>
            {createMut.isPending ? "Saving…" : "Create expense"}
          </Button>
          <Button asChild variant="secondary" type="button">
            <Link to={`/groups/${id}`}>Cancel</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
