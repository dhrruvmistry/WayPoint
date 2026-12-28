"use client";
import { useEffect, useState } from "react";

const LETTERS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
/** One word on a split-flap board. Letters roll through until they land, left to right. */
export function FlapText({ text, size, delay = 0 }: { text: string; size: number; delay?: number }) {
  const goal = text.toUpperCase().slice(0, size).padEnd(size);
  const [step, setStep] = useState(0);
  const end = size * 2 + 7;
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { const t = setTimeout(() => setStep(end), 0); return () => clearTimeout(t); }
    let n = 0;
    let timer = 0;
    const wait = setTimeout(() => { timer = window.setInterval(() => { setStep(++n); if (n >= end) clearInterval(timer); }, 62); }, delay);
    return () => { clearTimeout(wait); clearInterval(timer); };
  }, [goal, end, delay]);
  return (
    <span className="inline-flex">
      <span className="sr-only">{text}</span>
      {[...goal].map((c, i) => {
        const done = step >= i * 2 + 7 || c === " " && step > 3;
        return <span key={i} aria-hidden className="flap" data-turning={!done && step > 0}><span>{done ? c : step ? LETTERS[(i * 7 + step * 5) % LETTERS.length] : ""}</span></span>;
      })}
    </span>
  );
}
