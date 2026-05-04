import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { signup } from "@/api/authApi";
import { mapAuthResponse } from "@/lib/authSession";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/errors";
import { applyFieldErrors, toastApiError } from "@/lib/formErrors";
import { signupSchema } from "@/schemas/auth";
import { useAuthStore } from "@/stores/authStore";

export default function SignupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (token) navigate("/", { replace: true });
  }, [token, navigate]);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      password_confirmation: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (values) =>
      signup({
        user: {
          name: values.name,
          email: values.email,
          password: values.password,
          password_confirmation: values.password_confirmation,
        },
      }),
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
      toast.success("Account created!");
      navigate("/", { replace: true });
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
      title="Split expenses, not friendships"
      subtitle="Create a free account to track who owes whom across trips, roommates, and nights out."
    >
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-8 shadow-xl shadow-zinc-200/50">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-zinc-900">Create your account</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-semibold text-[var(--color-brand)] hover:text-[var(--color-brand-dark)]"
            >
              Sign in
            </Link>
          </p>
        </div>

        <form
          className="space-y-5"
          onSubmit={handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <div>
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              autoComplete="name"
              aria-invalid={errors.name ? "true" : "false"}
              {...register("name")}
            />
            {errors.name && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {errors.name.message}
              </p>
            )}
          </div>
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
              autoComplete="new-password"
              aria-invalid={errors.password ? "true" : "false"}
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {errors.password.message}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="password_confirmation">Confirm password</Label>
            <Input
              id="password_confirmation"
              type="password"
              autoComplete="new-password"
              aria-invalid={errors.password_confirmation ? "true" : "false"}
              {...register("password_confirmation")}
            />
            {errors.password_confirmation && (
              <p className="mt-1.5 text-sm text-red-600" role="alert">
                {errors.password_confirmation.message}
              </p>
            )}
          </div>
          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Creating account…" : "Create account"}
          </Button>
        </form>
      </div>
    </AuthSplitLayout>
  );
}
