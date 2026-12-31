import { create } from "zustand";

export type ThemeMode = "light" | "dark";

const getInitialTheme = (): ThemeMode => {
  if (typeof window === "undefined") return "light";
  const saved = window.localStorage.getItem("nexora_theme");
  const mode: ThemeMode = saved === "dark" ? "dark" : "light";
  document.documentElement.classList.toggle("dark", mode === "dark");
  return mode;
};

interface AppUIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  activeFeedFilter: string;
  setActiveFeedFilter: (tag: string) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  notifDrawerOpen: boolean;
  setNotifDrawerOpen: (open: boolean) => void;
}

export const useAppStore = create<AppUIState>((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  activeFeedFilter: "",
  setActiveFeedFilter: (tag) => set({ activeFeedFilter: tag }),
  theme: getInitialTheme(),
  setTheme: (mode) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("nexora_theme", mode);
      document.documentElement.classList.toggle("dark", mode === "dark");
    }
    set({ theme: mode });
  },
  toggleTheme: () =>
    set((s) => {
      const next: ThemeMode = s.theme === "dark" ? "light" : "dark";
      if (typeof window !== "undefined") {
        window.localStorage.setItem("nexora_theme", next);
        document.documentElement.classList.toggle("dark", next === "dark");
      }
      return { theme: next };
    }),
  notifDrawerOpen: false,
  setNotifDrawerOpen: (open) => set({ notifDrawerOpen: open }),
}));
