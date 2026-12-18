import { create } from "zustand";
import api from "../lib/api";

export const useAuthStore = create((set) => ({
  user: null,
  loading: true,
  authenticated: false,

  setUser: (user) =>
    set({
      user,
      authenticated: Boolean(user),
      loading: false,
    }),

  restoreSession: async () => {
    try {
      const response = await api.get("/auth/me");

      set({
        user: response.data.user,
        authenticated: true,
        loading: false,
      });
    } catch {
      set({
        user: null,
        authenticated: false,
        loading: false,
      });
    }
  },

  logout: async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      set({
        user: null,
        authenticated: false,
        loading: false,
      });
    }
  },
}));