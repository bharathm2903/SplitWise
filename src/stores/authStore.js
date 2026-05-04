import { create } from "zustand";
import { persist } from "zustand/middleware";

const STORAGE_KEY = "split-auth";

export const useAuthStore = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      /** @param {{ api_token: string; user?: object }} data */
      setSession: (data) =>
        set({
          token: data.api_token,
          user: data.user ?? null,
        }),
      setUser: (user) => set({ user }),
      logout: () => set({ token: null, user: null }),
    }),
    { name: STORAGE_KEY },
  ),
);
