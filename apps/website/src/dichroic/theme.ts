export type ThemeMode = "dark" | "light";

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
