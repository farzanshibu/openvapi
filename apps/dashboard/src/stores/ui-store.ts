import { create } from "zustand";

interface UiState {
  sidebarCollapsed: boolean;
  activeOrg: string | null;
  toggleSidebar: () => void;
  setActiveOrg: (org: string | null) => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  activeOrg: null,
  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setActiveOrg: (org) => set({ activeOrg: org }),
}));
