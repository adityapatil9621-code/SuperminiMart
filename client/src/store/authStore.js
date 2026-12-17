import { create } from "zustand";
import { signOut } from "firebase/auth";

import { auth } from "../config/firebase";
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
      try {
        await signOut(auth);
      } catch {
        // Backend session has already been cleared.
      }

      set({
        user: null,
        authenticated: false,
        loading: false,
      });
    }
  },
}));