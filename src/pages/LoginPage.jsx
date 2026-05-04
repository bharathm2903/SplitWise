import { useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { login } from "@/api/authApi";
import { mapAuthResponse } from "@/lib/authSession";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/errors";
import { applyFieldErrors, toastApiError } from "@/lib/formErrors";
import { loginSchema } from "@/schemas/auth";
import { useAuthStore } from "@/stores/authStore";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const token = useAuthStore((s) => s.token);

  const from = location.state?.from?.pathname ?? "/";

  useEffect(() => {
    if (token) navigate(from, { replace: true });
  }, [token, from, navigate]);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (data) => {
      const { api_token, user } = mapAuthResponse(data);
      if (!api_token) {
        toast.error("Unexpected response from server.");
        return;
      }
      setSession({ api_token, user });
      if (user) {
        queryClient.setQueryData(["me"], user);
      } else {
        queryClient.invalidateQueries({ queryKey: ["me"] });
      }
      toast.success("Welcome back!");
      navigate(from, { replace: true });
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
    <AuthSplitLayout
      title="Welcome back"
      subtitle="Sign in to see your groups, balances, and shared expenses in one calm place."
    >
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-8 shadow-xl shadow-zinc-200/50">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-zinc-900">Sign in</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Use the email and password for your account.
          </p>
        </div>

        <form
          className="space-y-5"
          onSubmit={handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={errors.email ? "true" : "false"}
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {errors.email.message}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={errors.password ? "true" : "false"}
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {errors.password.message}
              </p>
            )}
          </div>
          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <p className="mt-8 text-center text-sm text-zinc-600">
          New to Split?{" "}
          <Link
            to="/signup"
            className="font-semibold text-[var(--color-brand)] hover:text-[var(--color-brand-dark)]"
          >
            Create an account
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
