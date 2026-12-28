"use client";
import { useState } from "react";

const Letters = ({ text }: { text: string }) => {
  let i = 0;
  return text.split(" ").map((word, k) => (
    <span key={k}>{k > 0 && " "}<span className="roll">{[...word].map((c, j) => <span key={j} style={{ "--i": i++ } as React.CSSProperties}>{c}</span>)}</span></span>
  ));
};

/** A headline whose letters roll out when the words change, and the new ones roll in. */
export function Roll({ text }: { text: string }) {
  const [words, setWords] = useState({ now: text, old: "" });
  if (words.now !== text) setWords({ now: text, old: words.now });
  return (
    <span className="relative block">
      <span className="sr-only">{text}</span>
      <span aria-hidden key={text} className="block"><Letters text={text} /></span>
      {words.old && <span aria-hidden key={`${words.old} out`} className="roll-out pointer-events-none absolute inset-x-0 top-0"><Letters text={words.old} /></span>}
    </span>
  );
}
