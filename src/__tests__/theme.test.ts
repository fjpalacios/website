import { beforeEach, describe, expect, it } from "vitest";

import { applyTheme, getSavedTheme, getTheme, initTheme, switchTheme, THEME_KEY } from "@/scripts/theme";

describe("theme", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.body.innerHTML = "";
    document.body.className = "";
  });

  it("defaults to dark and reads only data-theme", () => {
    expect(getTheme()).toBe("dark");
    document.body.classList.add("light");
    expect(getTheme()).toBe("dark");
    document.documentElement.dataset.theme = "light";
    expect(getTheme()).toBe("light");
  });

  it("applyTheme sets data-theme and no theme classes", () => {
    applyTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.classList.contains("light")).toBe(false);
    expect(document.body.classList.contains("light")).toBe(false);
  });

  it("switchTheme flips and persists", () => {
    document.documentElement.dataset.theme = "dark";
    switchTheme();
    expect(getTheme()).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("getSavedTheme rejects values that are not a theme", () => {
    localStorage.setItem(THEME_KEY, "solarized");
    expect(getSavedTheme()).toBe("dark");
    localStorage.setItem(THEME_KEY, "light");
    expect(getSavedTheme()).toBe("light");
  });

  it("initTheme applies the saved theme and wires the toggle", () => {
    localStorage.setItem(THEME_KEY, "light");
    document.body.innerHTML = '<button id="theme-toggle"></button>';
    initTheme();
    expect(getTheme()).toBe("light");
    document.getElementById("theme-toggle")?.click();
    expect(getTheme()).toBe("dark");
  });
});
