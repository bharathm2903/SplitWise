import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createGroup } from "@/api/groupsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/errors";
import { applyFieldErrors, toastApiError } from "@/lib/formErrors";
import { createGroupSchema } from "@/schemas/group";
import { CURRENCY_CODES, SETTLE_UP_STRATEGIES } from "@/constants/domain";

export default function CreateGroupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createGroupSchema),
    defaultValues: {
      name: "",
      currency: "USD",
      description: "",
      settle_up_strategy: SETTLE_UP_STRATEGIES[0]?.value ?? "simplified_debts",
    },
  });

  const mutation = useMutation({
    mutationFn: (values) =>
      createGroup({
        group: {
          name: values.name,
          currency: values.currency,
          description: values.description,
          settle_up_strategy: values.settle_up_strategy,
        },
      }),
    onSuccess: (group) => {
      if (group?.id) {
        queryClient.invalidateQueries({ queryKey: ["groups"] });
        queryClient.invalidateQueries({ queryKey: ["group", group.id] });
        toast.success("Group created");
        navigate(`/groups/${group.id}`);
        return;
      }
      toast.error("Unexpected response from server.");
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        applyFieldErrors(setError, err.fieldErrors);
        const hasFields =
          err.fieldErrors && Object.keys(err.fieldErrors).length > 0;
        if (!hasFields) toastApiError(err, toast);
        return;
      }
      toastApiError(err, toast);
    },
  });

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-6">
        <Link
          to="/groups"
          className="text-sm font-medium text-[var(--color-brand)] hover:underline"
        >
          ← Back to groups
        </Link>
        <h1 className="mt-4 text-2xl font-bold text-zinc-900">New group</h1>
        <p className="mt-1 text-sm text-zinc-500">
          All fields are sent to <code className="text-xs">POST /groups</code>{" "}
          as required by your API.
        </p>
      </div>

      <form
        className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
        onSubmit={handleSubmit((v) => mutation.mutate(v))}
        noValidate
      >
        {errors.root?.message && (
          <p className="text-sm text-red-600" role="alert">
            {errors.root.message}
          </p>
        )}
        <div>
          <Label htmlFor="name">Group name</Label>
          <Input id="name" {...register("name")} aria-invalid={!!errors.name} />
          {errors.name && (
            <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="currency">Currency</Label>
          <select
            id="currency"
            className="flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
            {...register("currency")}
          >
            {CURRENCY_CODES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {errors.currency && (
            <p className="mt-1 text-sm text-red-600">
              {errors.currency.message}
            </p>
          )}
        </div>
        <div>
          <Label htmlFor="description">Description</Label>
          <textarea
            id="description"
            rows={3}
            className="flex w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
            placeholder="Optional details visible to members"
            {...register("description")}
          />
          {errors.description && (
            <p className="mt-1 text-sm text-red-600">
              {errors.description.message}
            </p>
          )}
        </div>
        <div>
          <Label htmlFor="settle_up_strategy">Settle-up strategy</Label>
          <select
            id="settle_up_strategy"
            className="flex h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus:border-[var(--color-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]/25"
            {...register("settle_up_strategy")}
          >
            {SETTLE_UP_STRATEGIES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {errors.settle_up_strategy && (
            <p className="mt-1 text-sm text-red-600">
              {errors.settle_up_strategy.message}
            </p>
          )}
        </div>
        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Creating…" : "Create group"}
          </Button>
          <Button asChild type="button" variant="secondary">
            <Link to="/groups">Cancel</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
