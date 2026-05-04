import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Tabs from "@radix-ui/react-tabs";
import { toast } from "sonner";
import { Check, Loader2, Plus, Trash2, X } from "lucide-react";
import {
  deleteGroup,
  fetchGroup,
  fetchGroupBalances,
  recalculateGroup,
} from "@/api/groupsApi";
import { listGroupExpenses } from "@/api/expensesApi";
import { listCategories, createCategory } from "@/api/categoriesApi";
import { addMember, removeMember } from "@/api/membersApi";
import { deleteExpense, markExpensePaid } from "@/api/expensesApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/errors";
import { applyFieldErrors, toastApiError } from "@/lib/formErrors";
import { createCategorySchema } from "@/schemas/category";
import { addMemberSchema } from "@/schemas/member";
import {
  DEFAULT_CATEGORY_ICON,
  DEFAULT_MEMBER_ROLE,
  DEFAULT_MEMBER_STATUS,
} from "@/constants/domain";
import { useAuthStore } from "@/stores/authStore";
import { isExpenseMarkedPaid } from "@/lib/expensePaid";
import { GroupExpenseCsvExport } from "@/components/group/GroupExpenseCsvExport.jsx";
import { GroupSettlementsTab } from "@/components/group/GroupSettlementsTab.jsx";

const GROUP_TAB_IDS = new Set([
  "overview",
  "members",
  "simplified",
  "settlements",
  "expenses",
  "categories",
]);

const EMPTY_EXPENSE_LIST_QUERY = {};

export default function GroupDetailPage() {
  const { groupId } = useParams();
  const id = Number(groupId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab = useMemo(() => {
    const t = searchParams.get("tab");
    return t && GROUP_TAB_IDS.has(t) ? t : "overview";
  }, [searchParams]);

  const setTab = useCallback(
    (next) => {
      setSearchParams(
        (prev) => {
          const p = new URLSearchParams(prev.toString());
          if (next === "overview") p.delete("tab");
          else p.set("tab", next);
          return p;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );
  const currentUserId = useAuthStore((s) => s.user?.id);

  const groupQuery = useQuery({
    queryKey: ["group", id],
    queryFn: () => fetchGroup(id),
    enabled: Number.isFinite(id),
  });

  const balancesRawQuery = useQuery({
    queryKey: ["group", id, "balances", { simplified: false }],
    queryFn: () => fetchGroupBalances(id, false),
    enabled: Number.isFinite(id),
  });

  const balancesSimpleQuery = useQuery({
    queryKey: ["group", id, "balances", { simplified: true }],
    queryFn: () => fetchGroupBalances(id, true),
    enabled: Number.isFinite(id),
  });

  const [expenseListFilters, setExpenseListFilters] = useState({
    start_date: "",
    end_date: "",
    category_id: "",
    paid_by: "",
    participant_id: "",
  });

  const expenseListQuery = useMemo(() => {
    const q = {};
    if (expenseListFilters.start_date?.trim())
      q.start_date = expenseListFilters.start_date.trim();
    if (expenseListFilters.end_date?.trim())
      q.end_date = expenseListFilters.end_date.trim();
    if (expenseListFilters.category_id)
      q.category_id = Number(expenseListFilters.category_id);
    if (expenseListFilters.paid_by) q.paid_by = Number(expenseListFilters.paid_by);
    if (expenseListFilters.participant_id)
      q.participant_id = Number(expenseListFilters.participant_id);
    return Object.keys(q).length ? q : EMPTY_EXPENSE_LIST_QUERY;
  }, [
    expenseListFilters.start_date,
    expenseListFilters.end_date,
    expenseListFilters.category_id,
    expenseListFilters.paid_by,
    expenseListFilters.participant_id,
  ]);

  const setExpenseFilter = useCallback((field, value) => {
    setExpenseListFilters((prev) => ({ ...prev, [field]: value }));
  }, []);

  const clearExpenseFilters = useCallback(() => {
    setExpenseListFilters({
      start_date: "",
      end_date: "",
      category_id: "",
      paid_by: "",
      participant_id: "",
    });
  }, []);

  const memberUserIds = useMemo(() => {
    const rows = balancesRawQuery.data ?? [];
    const ids = new Set();
    for (const r of rows) {
      if (r.user_id != null) ids.add(Number(r.user_id));
      else if (r.user?.id != null) ids.add(Number(r.user.id));
    }
    return [...ids].sort((a, b) => a - b);
  }, [balancesRawQuery.data]);

  const expensesQuery = useQuery({
    queryKey: ["group", id, "expenses", expenseListQuery],
    queryFn: () => listGroupExpenses(id, expenseListQuery),
    enabled: Number.isFinite(id),
  });

  const categoriesQuery = useQuery({
    queryKey: ["categories", id],
    queryFn: () => listCategories(id),
    enabled: Number.isFinite(id),
  });

  const deleteGroupMut = useMutation({
    mutationFn: () => deleteGroup(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      toast.success("Group removed");
      navigate("/groups");
    },
    onError: (e) => toastApiError(e, toast),
  });

  const recalcMut = useMutation({
    mutationFn: () => recalculateGroup(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["group", id, "balances"] });
      toast.success("Balances refreshed");
    },
    onError: () => {
      toast.message("Recalculate is not available on this server.");
    },
  });

  const deleteExpenseMut = useMutation({
    mutationFn: (expenseId) => deleteExpense(expenseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["group", id, "expenses"] });
      queryClient.invalidateQueries({ queryKey: ["group", id, "balances"] });
      queryClient.invalidateQueries({ queryKey: ["group", id, "settlements"] });
      toast.success("Expense deleted");
    },
    onError: (e) => toastApiError(e, toast),
  });

  const markExpensePaidMut = useMutation({
    mutationFn: ({ expenseId, paid }) => markExpensePaid(expenseId, paid),
    onSuccess: (_, { paid }) => {
      queryClient.invalidateQueries({ queryKey: ["group", id, "expenses"] });
      queryClient.invalidateQueries({ queryKey: ["group", id, "balances"] });
      queryClient.invalidateQueries({ queryKey: ["group", id, "settlements"] });
      toast.success(paid ? "Marked as paid" : "Marked as unpaid");
    },
    onError: (e) => toastApiError(e, toast),
  });

  const categoryForm = useForm({
    resolver: zodResolver(createCategorySchema),
    defaultValues: { name: "", icon: DEFAULT_CATEGORY_ICON },
  });

  const createCategoryMut = useMutation({
    mutationFn: (values) =>
      createCategory({
        category: {
          group_id: id,
          name: values.name,
          icon: values.icon,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories", id] });
      categoryForm.reset({ name: "", icon: DEFAULT_CATEGORY_ICON });
      toast.success("Category created");
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        applyFieldErrors(categoryForm.setError, err.fieldErrors);
        const hasFields =
          err.fieldErrors && Object.keys(err.fieldErrors).length > 0;
        if (!hasFields) toastApiError(err, toast);
        return;
      }
      toastApiError(err, toast);
    },
  });

  const memberForm = useForm({
    resolver: zodResolver(addMemberSchema),
    defaultValues: {
      user_id: "",
      role: DEFAULT_MEMBER_ROLE,
      status: DEFAULT_MEMBER_STATUS,
    },
  });

  const removeMemberMut = useMutation({
    mutationFn: (userId) => removeMember(id, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["group", id, "balances"] });
      queryClient.invalidateQueries({ queryKey: ["group", id] });
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      toast.success("Member removed from group");
    },
    onError: (e) => toastApiError(e, toast),
  });

  const addMemberMut = useMutation({
    mutationFn: (values) =>
      addMember(id, {
        user_id: Number(values.user_id),
        role: values.role.trim(),
        status: values.status.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["group", id, "balances"] });
      memberForm.reset({
        user_id: "",
        role: DEFAULT_MEMBER_ROLE,
        status: DEFAULT_MEMBER_STATUS,
      });
      toast.success("Member added");
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        applyFieldErrors(memberForm.setError, err.fieldErrors);
        const hasFields =
          err.fieldErrors && Object.keys(err.fieldErrors).length > 0;
        if (!hasFields) toastApiError(err, toast);
        return;
      }
      toastApiError(err, toast);
    },
  });

  const g = groupQuery.data;

  if (!Number.isFinite(id)) {
    return <p className="text-red-600">Invalid group.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to="/groups"
            className="text-sm font-medium text-[var(--color-brand)] hover:underline"
          >
            ← Groups
          </Link>
          {groupQuery.isLoading && (
            <div className="mt-3 h-8 w-48 animate-pulse rounded bg-zinc-200" />
          )}
          {groupQuery.isError && (
            <p className="mt-3 text-red-600">Failed to load this group.</p>
          )}
          {g && (
            <>
              <h1 className="mt-2 text-2xl font-bold text-zinc-900">{g.name}</h1>
              <p className="mt-1 text-sm text-zinc-500">
                {g.currency}
                {g.description ? ` · ${g.description}` : ""}
              </p>
            </>
          )}
        </div>
        {g && (
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link to={`/groups/${id}/expenses/new`}>
                <Plus className="h-4 w-4" aria-hidden />
                Add expense
              </Link>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => recalcMut.mutate()}
              disabled={recalcMut.isPending}
            >
              Recalculate
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="text-red-700 hover:bg-red-50"
              onClick={() => {
                if (
                  window.confirm(
                    "Remove this group from your list? This may be a soft delete on the server.",
                  )
                ) {
                  deleteGroupMut.mutate();
                }
              }}
              disabled={deleteGroupMut.isPending}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete
            </Button>
          </div>
        )}
      </div>

      {g && (
        <Tabs.Root value={tab} onValueChange={setTab}>
          <Tabs.List className="flex flex-wrap gap-1 rounded-xl border border-zinc-200 bg-zinc-100/80 p-1">
            {[
              ["overview", "Overview"],
              ["members", "Members & balances"],
              ["simplified", "Simplified"],
              ["settlements", "Settlements"],
              ["expenses", "Expenses"],
              ["categories", "Categories"],
            ].map(([value, label]) => (
              <Tabs.Trigger
                key={value}
                value={value}
                className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 transition data-[state=active]:bg-white data-[state=active]:text-zinc-900 data-[state=active]:shadow-sm"
              >
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          <Tabs.Content value="overview" className="mt-6 outline-none">
            <div className="space-y-4">
              <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium uppercase text-zinc-400">
                      Settle-up
                    </dt>
                    <dd className="font-medium text-zinc-900">
                      {g.settle_up_strategy}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase text-zinc-400">
                      Group id
                    </dt>
                    <dd className="font-mono text-zinc-900">{g.id}</dd>
                  </div>
                </dl>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Group members</h3>
                <p className="mb-2 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <Check
                      className="h-3.5 w-3.5 text-emerald-600"
                      aria-hidden
                    />
                    In this group
                  </span>
                  <span className="mx-2 text-zinc-300">·</span>
                  <span className="inline-flex items-center gap-1">
                    <X className="h-3.5 w-3.5 text-red-500" aria-hidden />
                    Remove from group
                  </span>
                </p>
                {balancesRawQuery.isError && (
                  <p className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    {balancesRawQuery.error?.message ??
                      "Could not load members from the API."}
                  </p>
                )}
                <MemberListCards
                  rows={balancesRawQuery.data ?? []}
                  loading={balancesRawQuery.isLoading}
                  variant="compact"
                  currentUserId={currentUserId}
                  removingUserId={
                    removeMemberMut.isPending ? removeMemberMut.variables : null
                  }
                  onRemoveMember={(userId) => {
                    const isSelf =
                      currentUserId != null && userId === Number(currentUserId);
                    const msg = isSelf
                      ? "Remove yourself from this group? You may lose access until someone adds you again."
                      : `Remove user #${userId} from this group?`;
                    if (window.confirm(msg)) {
                      removeMemberMut.mutate(userId);
                    }
                  }}
                />
              </div>
              <div className="flex flex-wrap gap-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/80 p-4 text-sm text-zinc-600">
                <span>Invite collaborators:</span>
                <Button asChild size="sm" variant="secondary">
                  <Link to="/groups/new">Create another group</Link>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setTab("members")}
                >
                  Add / remove members
                </Button>
              </div>
            </div>
          </Tabs.Content>

          <Tabs.Content value="members" className="mt-6 outline-none">
            <p className="mb-3 text-sm text-zinc-500">
              From <code className="text-xs">GET /groups/:id/balances</code>{" "}
              (raw / full member rows), or{" "}
              <code className="text-xs">GET /groups/:id/members</code> if balances
              returns no list.
            </p>
            {balancesRawQuery.isError && (
              <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {balancesRawQuery.error?.message ??
                  "Could not load members from the API."}
              </p>
            )}
            <MemberListCards
              rows={balancesRawQuery.data ?? []}
              loading={balancesRawQuery.isLoading}
              variant="default"
              currentUserId={currentUserId}
              removingUserId={
                removeMemberMut.isPending ? removeMemberMut.variables : null
              }
              onRemoveMember={(userId) => {
                const isSelf =
                  currentUserId != null && userId === Number(currentUserId);
                const msg = isSelf
                  ? "Remove yourself from this group? You may lose access until someone adds you again."
                  : `Remove user #${userId} from this group?`;
                if (window.confirm(msg)) {
                  removeMemberMut.mutate(userId);
                }
              }}
            />
            <form
              className="mt-8 max-w-md space-y-4 rounded-xl border border-zinc-200 bg-white p-5"
              onSubmit={memberForm.handleSubmit((v) => addMemberMut.mutate(v))}
            >
              <h3 className="font-semibold text-zinc-900">Add member</h3>
              <p className="text-xs text-zinc-500">
                Calls <code className="rounded bg-zinc-100 px-1">POST /groups/:id/members</code>{" "}
                with <code className="rounded bg-zinc-100 px-1">user_id</code>,{" "}
                <code className="rounded bg-zinc-100 px-1">role</code>,{" "}
                <code className="rounded bg-zinc-100 px-1">status</code>.
              </p>
              <div>
                <Label htmlFor="user_id">User id</Label>
                <Input
                  id="user_id"
                  type="number"
                  min={1}
                  step={1}
                  placeholder="e.g. 42"
                  {...memberForm.register("user_id")}
                />
                {memberForm.formState.errors.user_id && (
                  <p className="mt-1 text-sm text-red-600">
                    {memberForm.formState.errors.user_id.message}
                  </p>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="role">Role</Label>
                  <Input id="role" {...memberForm.register("role")} />
                </div>
                <div>
                  <Label htmlFor="status">Status</Label>
                  <Input id="status" {...memberForm.register("status")} />
                </div>
              </div>
              <Button type="submit" disabled={addMemberMut.isPending}>
                {addMemberMut.isPending ? "Adding…" : "Add member"}
              </Button>
            </form>
          </Tabs.Content>

          <Tabs.Content value="simplified" className="mt-6 outline-none">
            <p className="mb-3 text-sm text-zinc-500">
              Same endpoint with <code className="text-xs">simplified=true</code>{" "}
              — fewer settlement edges when the API supports it.
            </p>
            <MemberListCards
              rows={balancesSimpleQuery.data ?? []}
              loading={balancesSimpleQuery.isLoading}
              variant="default"
              currentUserId={currentUserId}
              removingUserId={
                removeMemberMut.isPending ? removeMemberMut.variables : null
              }
              onRemoveMember={(userId) => {
                const isSelf =
                  currentUserId != null && userId === Number(currentUserId);
                const msg = isSelf
                  ? "Remove yourself from this group? You may lose access until someone adds you again."
                  : `Remove user #${userId} from this group?`;
                if (window.confirm(msg)) {
                  removeMemberMut.mutate(userId);
                }
              }}
            />
          </Tabs.Content>

          <Tabs.Content value="settlements" className="mt-6 outline-none">
            <p className="mb-4 text-sm text-zinc-500">
              Record payments between members, optionally link to an expense, or submit many
              lines at once via batch. Suggestions use per-user net balances when the API
              exposes numeric fields on balance rows.
            </p>
            <GroupSettlementsTab
              groupId={id}
              memberIds={memberUserIds}
              balanceRowsSimplified={balancesSimpleQuery.data ?? []}
              balanceRowsRaw={balancesRawQuery.data ?? []}
              expenses={expensesQuery.data ?? []}
            />
          </Tabs.Content>

          <Tabs.Content value="expenses" className="mt-6 outline-none">
            <GroupExpenseCsvExport
              groupId={id}
              filters={expenseListFilters}
              onFilterChange={setExpenseFilter}
              onClearFilters={clearExpenseFilters}
              memberIds={memberUserIds}
              categories={categoriesQuery.data ?? []}
            />
            {expensesQuery.isLoading && (
              <div className="h-32 animate-pulse rounded-xl bg-zinc-200/80" />
            )}
            {expensesQuery.isError && (
              <p className="text-red-600">Could not load expenses.</p>
            )}
            {(expensesQuery.data?.length ?? 0) === 0 &&
              !expensesQuery.isLoading && (
                <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-zinc-500">
                  No expenses yet.{" "}
                  <Link
                    className="font-medium text-[var(--color-brand)] hover:underline"
                    to={`/groups/${id}/expenses/new`}
                  >
                    Add one
                  </Link>
                </p>
              )}
            {(expensesQuery.data?.length ?? 0) > 0 && (
              <ul className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
                {expensesQuery.data.map((row) => {
                  const paid = isExpenseMarkedPaid(row);
                  const busy =
                    markExpensePaidMut.isPending &&
                    markExpensePaidMut.variables?.expenseId === row.id;
                  return (
                    <li
                      key={row.id ?? JSON.stringify(row)}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-zinc-900">
                          {row.title ?? "Expense"}
                        </span>
                        <span className="ml-2 text-zinc-500">
                          {row.amount} {row.currency}
                        </span>
                        {row.expense_date && (
                          <span className="ml-2 text-zinc-400">{row.expense_date}</span>
                        )}
                        {paid ? (
                          <span className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200/80">
                            <Check className="h-3 w-3" aria-hidden />
                            Paid
                          </span>
                        ) : null}
                      </div>
                      {row.id != null && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy || deleteExpenseMut.isPending}
                            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50 disabled:opacity-50"
                            onClick={() =>
                              markExpensePaidMut.mutate({
                                expenseId: row.id,
                                paid: !paid,
                              })
                            }
                          >
                            {busy ? "Saving…" : paid ? "Mark unpaid" : "Mark as paid"}
                          </button>
                          <button
                            type="button"
                            className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                            disabled={deleteExpenseMut.isPending || busy}
                            onClick={() => {
                              if (window.confirm("Delete this expense?")) {
                                deleteExpenseMut.mutate(row.id);
                              }
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Tabs.Content>

          <Tabs.Content value="categories" className="mt-6 outline-none">
            <div className="grid gap-8 lg:grid-cols-2">
              <div>
                <h3 className="font-semibold text-zinc-900">Existing</h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {(categoriesQuery.data ?? []).length === 0 && !categoriesQuery.isLoading && (
                    <li className="text-zinc-500">No categories — create one for expenses.</li>
                  )}
                  {(categoriesQuery.data ?? []).map((c) => (
                    <li
                      key={c.id}
                      className="flex justify-between rounded-lg border border-zinc-100 bg-white px-3 py-2"
                    >
                      <span>{c.name}</span>
                      <span className="text-zinc-400">{c.icon}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <form
                className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5"
                onSubmit={categoryForm.handleSubmit((v) =>
                  createCategoryMut.mutate(v),
                )}
              >
                <h3 className="font-semibold text-zinc-900">New category</h3>
                <div>
                  <Label htmlFor="cat_name">Name</Label>
                  <Input id="cat_name" {...categoryForm.register("name")} />
                  {categoryForm.formState.errors.name && (
                    <p className="mt-1 text-sm text-red-600">
                      {categoryForm.formState.errors.name.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="cat_icon">Icon</Label>
                  <Input id="cat_icon" {...categoryForm.register("icon")} />
                  <p className="mt-1 text-xs text-zinc-400">
                    Short label (e.g. emoji or icon key) — required by API.
                  </p>
                </div>
                <Button type="submit" disabled={createCategoryMut.isPending}>
                  {createCategoryMut.isPending ? "Saving…" : "Create category"}
                </Button>
              </form>
            </div>
          </Tabs.Content>
        </Tabs.Root>
      )}
    </div>
  );
}

function memberStatusActive(status) {
  if (status == null || status === "") return true;
  const s = String(status).toLowerCase();
  if (s.includes("left") || s.includes("removed") || s.includes("inactive")) {
    return false;
  }
  if (s.includes("pending")) return false;
  return true;
}

/** Card list: check = in group, X button = remove member. */
function MemberListCards({
  rows,
  loading,
  onRemoveMember,
  removingUserId,
  currentUserId,
  variant = "default",
}) {
  const compact = variant === "compact";
  if (loading) {
    return (
      <ul className="space-y-2">
        {[1, 2, 3].map((i) => (
          <li
            key={i}
            className="h-14 animate-pulse rounded-xl bg-zinc-200/70"
          />
        ))}
      </ul>
    );
  }
  if (!rows.length) {
    return (
      <p className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500">
        No members loaded yet. Open the Members & balances tab after the API
        returns data for this group.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {rows.map((row, i) => {
        const uid =
          row.user_id != null
            ? Number(row.user_id)
            : row.user?.id != null
              ? Number(row.user.id)
              : null;
        const canRemove =
          onRemoveMember && uid != null && Number.isFinite(uid);
        const busy = removingUserId === uid;
        const active = memberStatusActive(row.status);
        const name =
          row.user?.name ??
          (uid != null ? `User #${uid}` : `Member ${i + 1}`);
        const isYou =
          currentUserId != null && uid === Number(currentUserId);
        return (
          <li
            key={row.id ?? row.user_id ?? row.user?.id ?? i}
            className={
              compact
                ? "flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 shadow-sm"
                : "flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm"
            }
          >
            <div
              className={
                active
                  ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100"
                  : "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-400 ring-1 ring-zinc-200"
              }
              title={active ? "Member in group" : "Status may be inactive"}
            >
              <Check className="h-5 w-5" strokeWidth={2.5} aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-medium text-zinc-900">{name}</span>
                {isYou ? (
                  <span className="text-xs font-medium text-[var(--color-brand)]">
                    You
                  </span>
                ) : null}
              </div>
              <div className="mt-0.5 text-xs text-zinc-500">
                <span className="capitalize">{row.role ?? "—"}</span>
                <span className="mx-1.5 text-zinc-300">·</span>
                <span>{row.status ?? "—"}</span>
                {!compact && row.balance_cache != null ? (
                  <>
                    <span className="mx-1.5 text-zinc-300">·</span>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {typeof row.balance_cache === "object"
                        ? JSON.stringify(row.balance_cache)
                        : String(row.balance_cache)}
                    </span>
                  </>
                ) : null}
              </div>
            </div>
            {onRemoveMember && canRemove ? (
              <button
                type="button"
                disabled={removingUserId != null}
                onClick={() => onRemoveMember(uid)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-transparent text-zinc-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label={busy ? "Removing member" : `Remove ${name} from group`}
                title="Remove from group"
              >
                {busy ? (
                  <Loader2 className="h-5 w-5 animate-spin text-red-500" aria-hidden />
                ) : (
                  <X className="h-5 w-5" strokeWidth={2.25} aria-hidden />
                )}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
