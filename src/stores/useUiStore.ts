import { create } from "zustand";

interface ToastItem {
  message: string;
  type: "success" | "error" | "info" | "warning";
}

export interface PendingClassLevelChange {
  newClassName: string;
  oldClassName: string;
  oldGradeNumber: number;
  newGradeNumber: number;
}

export type NavigationIntent =
  | "below_kkm"
  | "below_kkm_co"
  | "tied_rank"
  | "missing"
  | "settings";

export interface NavigationTarget {
  page: string;
  studentId?: string;
  subjectId?: string;
  fieldKey?: string;
  targetId?: string;
  intent?: NavigationIntent;
  requestId: number;
}

interface UiState {
  toast: ToastItem | null;
  isLoading: boolean;
  activeNilaiTab: string;
  isMobileMenuOpen: boolean;
  isERaporModalOpen: boolean;
  pendingClassLevelChange: PendingClassLevelChange | null;
  navigationTarget: NavigationTarget | null;

  // Actions
  setToast: (toast: ToastItem | null) => void;
  showToast: (message: string, type?: "success" | "error" | "info" | "warning") => void;
  setIsLoading: (isLoading: boolean) => void;
  setActiveNilaiTab: (activeNilaiTab: string) => void;
  setIsMobileMenuOpen: (isMobileMenuOpen: boolean) => void;
  setIsERaporModalOpen: (isERaporModalOpen: boolean) => void;
  setPendingClassLevelChange: (change: PendingClassLevelChange | null) => void;
  setNavigationTarget: (target: Omit<NavigationTarget, "requestId"> | null) => void;
  clearNavigationTarget: (requestId?: number) => void;
}

export const useUiStore = create<UiState>((set) => {
  let toastTimer: any = null;
  let nextNavRequestId = 1;

  return {
    toast: null,
    isLoading: true,
    activeNilaiTab: "keseluruhan",
    isMobileMenuOpen: false,
    isERaporModalOpen: false,
    pendingClassLevelChange: null,
    navigationTarget: null,

    setToast: (toast) => set({ toast }),

    showToast: (message, type = "info") => {
      if (toastTimer) {
        clearTimeout(toastTimer);
      }
      set({ toast: { message, type } });
      toastTimer = setTimeout(() => {
        set({ toast: null });
        toastTimer = null;
      }, 3000);
    },

    setIsLoading: (isLoading) => set({ isLoading }),
    setActiveNilaiTab: (activeNilaiTab) => set({ activeNilaiTab }),
    setIsMobileMenuOpen: (isMobileMenuOpen) => set({ isMobileMenuOpen }),
    setIsERaporModalOpen: (isERaporModalOpen) => set({ isERaporModalOpen }),
    setPendingClassLevelChange: (pendingClassLevelChange) => set({ pendingClassLevelChange }),
    setNavigationTarget: (target) => {
      if (!target) {
        set({ navigationTarget: null });
        return;
      }
      const requestId = nextNavRequestId++;
      set({
        navigationTarget: {
          ...target,
          requestId,
        },
      });
    },
    clearNavigationTarget: (requestId) =>
      set((state) => {
        if (requestId !== undefined && state.navigationTarget?.requestId !== requestId) {
          return state;
        }
        return { navigationTarget: null };
      }),
  };
});
