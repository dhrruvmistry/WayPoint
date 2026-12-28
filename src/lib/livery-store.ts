"use client";
import { useSyncExternalStore } from "react";
import { LIVERIES, LIVERY_COOKIE, liveryById, liveryVars } from "./liveries";

const listeners = new Set<() => void>();
const current = () => document.documentElement.dataset.livery ?? LIVERIES[0].id;

export function setLivery(id: string) {
  const l = liveryById(id);
  const root = document.documentElement;
  root.dataset.livery = l.id;
  for (const [k, v] of Object.entries(liveryVars(l))) root.style.setProperty(k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", l.sky);
  document.cookie = `${LIVERY_COOKIE}=${l.id};path=/;max-age=31536000;samesite=lax`;
  listeners.forEach((f) => f());
}

export const useLivery = () =>
  liveryById(useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, current, () => LIVERIES[0].id));
