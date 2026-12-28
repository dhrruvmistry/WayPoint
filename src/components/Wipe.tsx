"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Ribbon } from "./Ribbon";

/** Covers the screen with the ribbon, then runs `then` behind it. The ribbon leaves once the page has changed. */
export function wipe(then: () => void) {
  const el = document.getElementById("wipe");
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return then();
  el.dataset.state = "in";
  setTimeout(then, 860);
}

export function Wipe() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = document.getElementById("wipe");
    if (el?.dataset.state !== "in") return;
    const t = setTimeout(() => {
      el.dataset.state = "out";
      setTimeout(() => { if (el.dataset.state === "out") el.dataset.state = ""; }, 1100);
    }, 250);
    return () => clearTimeout(t);
  }, [path]);
  return <Ribbon id="wipe" className="wipe" />;
}
