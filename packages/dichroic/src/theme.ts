export type ThemeMode = "dark" | "light";

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const STORAGE_KEY = "dichroic-theme";
const darkMedia = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<(theme: ThemeMode) => void>();

export function getTheme(): ThemeMode {
  const attr = document.documentElement.dataset.theme;
  if (attr === "dark" || attr === "light") return attr;
  return darkMedia.matches ? "dark" : "light";
}

export function isDarkTheme(): boolean {
  return getTheme() === "dark";
}

export function setTheme(theme: ThemeMode, persist = true): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }
  listeners.forEach((cb) => cb(theme));
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = isDarkTheme() ? "light" : "dark";
  setTheme(next, true);
  return next;
}

export function initTheme(): ThemeMode {
  let initial: ThemeMode = darkMedia.matches ? "dark" : "light";
  try {
    const param = new URLSearchParams(window.location.search).get("theme");
    if (param === "dark" || param === "light") {
      setTheme(param, false);
      return param;
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "dark" || saved === "light") initial = saved;
  } catch {
    // Ignore storage errors
  }
  setTheme(initial, false);

  darkMedia.addEventListener("change", (e) => {
    try {
      if (localStorage.getItem(STORAGE_KEY)) return;
    } catch {
      // Ignore
    }
    setTheme(e.matches ? "dark" : "light", false);
  });

  return initial;
}

export function onThemeChange(cb: (theme: ThemeMode) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function parseCssColor(raw: string, fallbackHex: string): RgbColor {
  const trimmed = raw.trim();
  if (trimmed.startsWith("#")) {
    const clean = trimmed.slice(1);
    const num = Number.parseInt(clean, 16);
    if (!Number.isNaN(num)) {
      return {
        r: ((num >> 16) & 255) / 255,
        g: ((num >> 8) & 255) / 255,
        b: (num & 255) / 255,
      };
    }
  }
  const rgbMatch = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]) / 255,
      g: Number(rgbMatch[2]) / 255,
      b: Number(rgbMatch[3]) / 255,
    };
  }
  const clean = fallbackHex.replace("#", "").trim();
  const num = Number.parseInt(clean, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

/** Reads active CSS custom properties so overrides in any app automatically drive WebGL2 shaders. */
export function readCssPalette() {
  const styles = getComputedStyle(document.documentElement);
  const dark = isDarkTheme();
  return {
    base: parseCssColor(styles.getPropertyValue("--surface-canvas"), dark ? "#0A0C10" : "#F3F2EE"),
    overlay: parseCssColor(
      styles.getPropertyValue("--surface-overlay"),
      dark ? "#13161D" : "#FAF9F6",
    ),
    primary: parseCssColor(
      styles.getPropertyValue("--accent-primary"),
      dark ? "#00D4FF" : "#0084D6",
    ),
    secondary: parseCssColor(
      styles.getPropertyValue("--accent-secondary"),
      dark ? "#FF2E93" : "#E01A68",
    ),
    warm: parseCssColor(styles.getPropertyValue("--accent-warm"), dark ? "#FFB020" : "#E07400"),
    error: parseCssColor(styles.getPropertyValue("--accent-error"), dark ? "#FF3B4E" : "#D91E36"),
  };
}
