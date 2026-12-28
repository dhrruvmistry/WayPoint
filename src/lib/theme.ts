"use client";
import { useSyncExternalStore } from "react";
import { type Theme } from "./palette";

const listeners = new Set<() => void>();
const current = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light") as Theme;

/** Switches theme. Where the browser can, the new one opens out from `from`. */
export function setTheme(theme: Theme, from?: { x: number; y: number }) {
  const apply = () => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
    listeners.forEach((f) => f());
  };
  if (!document.startViewTransition || !from || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
  const r = Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y));
  document.startViewTransition(apply).ready.then(() =>
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${from.x}px ${from.y}px)`, `circle(${r}px at ${from.x}px ${from.y}px)`] },
      { duration: 700, easing: "cubic-bezier(0.65, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
    )).catch(() => {});
}
export const useTheme = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, current, () => "light" as Theme);
