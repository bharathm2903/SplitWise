import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { configureApiAuth } from "@/lib/api/client";
import { useAuthStore } from "@/stores/authStore";

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    configureApiAuth(
      () => useAuthStore.getState().token,
      () => {
        const hadSession = !!useAuthStore.getState().token;
        useAuthStore.getState().logout();
        queryClient.removeQueries({ queryKey: ["me"] });
        if (hadSession) {
          toast.error("Session expired. Please sign in again.");
          navigate("/login", { replace: true });
        }
      },
    );
  }, [navigate, queryClient]);

  return children;
}
