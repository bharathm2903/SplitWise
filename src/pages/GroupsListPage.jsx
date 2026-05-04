import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { listGroups } from "@/api/groupsApi";
import { Button } from "@/components/ui/button";

export default function GroupsListPage() {
  const { data: groups = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["groups"],
    queryFn: listGroups,
  });

  const active = groups.filter((g) => !g.deleted_at);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Your groups</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Groups you belong to from the API.
          </p>
        </div>
        <Button asChild size="md">
          <Link to="/groups/new" className="no-underline">
            <Plus className="h-4 w-4" aria-hidden />
            New group
          </Link>
        </Button>
      </div>

      {isLoading && (
        <div className="grid gap-3 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl bg-zinc-200/80"
            />
          ))}
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error?.message ?? "Could not load groups."}{" "}
          <button
            type="button"
            className="font-medium underline"
            onClick={() => refetch()}
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && active.length === 0 && (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <p className="text-zinc-600">No groups yet.</p>
          <Button asChild className="mt-4">
            <Link to="/groups/new">Create your first group</Link>
          </Button>
        </div>
      )}

      {!isLoading && !isError && active.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {active.map((g) => (
            <li key={g.id}>
              <Link
                to={`/groups/${g.id}`}
                className="block rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-[var(--color-brand)]/40 hover:shadow-md"
              >
                <h2 className="font-semibold text-zinc-900">{g.name}</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  {g.currency}
                  {g.description ? ` · ${g.description}` : ""}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
