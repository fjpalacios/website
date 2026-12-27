import { showEditorMessage } from "@scripts/editorVim";
import { colorschemeMessage } from "@scripts/editorVim";

export type Theme = "dark" | "light";

export const THEME_KEY = "theme";
export const DEFAULT_THEME: Theme = "dark";

let themeSwitchFrameToken = 0;

// html[data-theme] is the single source of truth: tokens.css keys the
// palette off it and the toggle icons follow it in CSS.
export function getTheme(): Theme {
  if (typeof document === "undefined") return DEFAULT_THEME;
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function invertTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

export function saveTheme(theme: Theme): void {
  if (typeof localStorage !== "undefined") localStorage.setItem(THEME_KEY, theme);
}

export function getSavedTheme(): Theme {
  if (typeof localStorage !== "undefined") {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : DEFAULT_THEME;
  }
  return DEFAULT_THEME;
}

export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme-switching", "");
  const frameToken = ++themeSwitchFrameToken;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (frameToken === themeSwitchFrameToken) root.removeAttribute("data-theme-switching");
    });
  });
  root.dataset.theme = theme;
}

export function setTheme(theme: Theme): void {
  applyTheme(theme);
  saveTheme(theme);
  showEditorMessage(colorschemeMessage(theme));
}

export function switchTheme(): void {
  setTheme(invertTheme(getTheme()));
}

export function initTheme(): void {
  if (typeof document === "undefined" || !document.body) return;
  const theme = getSavedTheme();
  if (getTheme() !== theme) applyTheme(theme);
  if (typeof localStorage !== "undefined" && !localStorage.getItem(THEME_KEY)) saveTheme(theme);
  const toggle = document.getElementById("theme-toggle");
  // initTheme runs on every view transition; binding twice would toggle
  // twice per click and look broken.
  if (toggle && !toggle.dataset.themeBound) {
    toggle.dataset.themeBound = "true";
    toggle.addEventListener("click", switchTheme);
  }
}
