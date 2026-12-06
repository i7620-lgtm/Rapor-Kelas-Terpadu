import { create } from "zustand";

export type ThemeMode = "light" | "dark";
export type FontSizeScale = "small" | "normal" | "large";

export const MIN_FONT_SCALE_LEVEL = -3;
export const MAX_FONT_SCALE_LEVEL = 3;
export const DEFAULT_FONT_SCALE_LEVEL = 0;
export const BASE_FONT_SIZE_PX = 16;
export const FONT_SIZE_STEP_PX = 1;

export const clampFontScaleLevel = (level: number): number => {
  if (!Number.isFinite(level)) return DEFAULT_FONT_SCALE_LEVEL;
  const rounded = Math.round(level);
  return Math.max(MIN_FONT_SCALE_LEVEL, Math.min(MAX_FONT_SCALE_LEVEL, rounded));
};

export const getFontSizePx = (level: number): number =>
  BASE_FONT_SIZE_PX + clampFontScaleLevel(level) * FONT_SIZE_STEP_PX;

export const getLegacyFontSizeCategory = (level: number): FontSizeScale => {
  const clamped = clampFontScaleLevel(level);
  if (clamped < 0) return "small";
  if (clamped > 0) return "large";
  return "normal";
};

export const parseSavedFontScaleLevel = (raw: string | null | undefined): number => {
  if (!raw) return DEFAULT_FONT_SCALE_LEVEL;
  const trimmed = raw.trim();
  if (trimmed === "small") return -2;
  if (trimmed === "normal") return 0;
  if (trimmed === "large") return 2;
  const parsed = Number(trimmed);
  if (Number.isFinite(parsed) && /^-?\d+$/.test(trimmed)) {
    return clampFontScaleLevel(parsed);
  }
  return DEFAULT_FONT_SCALE_LEVEL;
};

interface AppearanceState {
  theme: ThemeMode;
  fontSize: FontSizeScale;
  fontScaleLevel: number;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  setFontSize: (fontSize: FontSizeScale) => void;
  setFontScaleLevel: (level: number) => void;
  increaseFontSize: () => void;
  decreaseFontSize: () => void;
  resetFontSize: () => void;
}

const getInitialTheme = (): ThemeMode => {
  try {
    const saved = localStorage.getItem("rkt_theme");
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore
  }
  return "light";
};

const getInitialFontScaleLevel = (): number => {
  try {
    const saved = localStorage.getItem("rkt_font_size");
    return parseSavedFontScaleLevel(saved);
  } catch {
    // ignore
  }
  return DEFAULT_FONT_SCALE_LEVEL;
};

export const applyThemeToDOM = (theme: ThemeMode) => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }
  try {
    localStorage.setItem("rkt_theme", theme);
  } catch {
    // ignore
  }
};

export const applyFontScaleToDOM = (level: number) => {
  const clamped = clampFontScaleLevel(level);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.setAttribute("data-font-size", getLegacyFontSizeCategory(clamped));
    root.setAttribute("data-font-level", String(clamped));
    root.style.fontSize = `${getFontSizePx(clamped)}px`;
  }
  try {
    localStorage.setItem("rkt_font_size", String(clamped));
  } catch {
    // ignore
  }
};

export const applyFontSizeToDOM = (fontSize: FontSizeScale) => {
  const level = fontSize === "small" ? -2 : fontSize === "large" ? 2 : 0;
  applyFontScaleToDOM(level);
};

// Apply on initial script evaluation
const initialTheme = getInitialTheme();
const initialFontScaleLevel = getInitialFontScaleLevel();
if (typeof document !== "undefined") {
  applyThemeToDOM(initialTheme);
  applyFontScaleToDOM(initialFontScaleLevel);
}

export const useAppearanceStore = create<AppearanceState>((set, get) => ({
  theme: initialTheme,
  fontScaleLevel: initialFontScaleLevel,
  fontSize: getLegacyFontSizeCategory(initialFontScaleLevel),

  toggleTheme: () => {
    const nextTheme = get().theme === "dark" ? "light" : "dark";
    applyThemeToDOM(nextTheme);
    set({ theme: nextTheme });
  },

  setTheme: (theme) => {
    applyThemeToDOM(theme);
    set({ theme });
  },

  setFontScaleLevel: (level) => {
    const clamped = clampFontScaleLevel(level);
    applyFontScaleToDOM(clamped);
    set({
      fontScaleLevel: clamped,
      fontSize: getLegacyFontSizeCategory(clamped),
    });
  },

  setFontSize: (fontSize) => {
    const level = fontSize === "small" ? -2 : fontSize === "large" ? 2 : 0;
    applyFontScaleToDOM(level);
    set({
      fontScaleLevel: level,
      fontSize,
    });
  },

  increaseFontSize: () => {
    const nextLevel = clampFontScaleLevel(get().fontScaleLevel + 1);
    applyFontScaleToDOM(nextLevel);
    set({
      fontScaleLevel: nextLevel,
      fontSize: getLegacyFontSizeCategory(nextLevel),
    });
  },

  decreaseFontSize: () => {
    const nextLevel = clampFontScaleLevel(get().fontScaleLevel - 1);
    applyFontScaleToDOM(nextLevel);
    set({
      fontScaleLevel: nextLevel,
      fontSize: getLegacyFontSizeCategory(nextLevel),
    });
  },

  resetFontSize: () => {
    applyFontScaleToDOM(DEFAULT_FONT_SCALE_LEVEL);
    set({
      fontScaleLevel: DEFAULT_FONT_SCALE_LEVEL,
      fontSize: "normal",
    });
  },
}));
