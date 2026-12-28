"use client";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, useVelocity } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { photo } from "@/lib/photo";

export type TripRow = { id: string; name: string; date: string; when: string; image: string | null };

/** Every trip as a line of type. Its photo follows the cursor. */
export function TripList({ rows }: { rows: TripRow[] }) {
  const [at, setAt] = useState<number | null>(null);
  const x = useMotionValue(0), y = useMotionValue(0);
  const spring = { stiffness: 260, damping: 28, mass: 0.6 };
  const sx = useSpring(x, spring), sy = useSpring(y, spring);
  const tilt = useSpring(useTransform(useVelocity(sx), [-1800, 1800], [-9, 9]), spring);
  const image = at === null ? null : rows[at]?.image;
  return (
    <>
      <ul className="mt-10 border-t border-line" onPointerLeave={() => setAt(null)} onPointerMove={(e) => { if (e.pointerType === "mouse") { x.set(e.clientX); y.set(e.clientY); } }}>
        {rows.map((t, i) => (
          <li key={t.id} className="rise border-b border-line" style={{ "--i": Math.min(i, 12) } as React.CSSProperties}>
            <Link href={`/trips/${t.id}`} onPointerEnter={(e) => { if (e.pointerType === "mouse") { if (at === null) { sx.jump(e.clientX); sy.jump(e.clientY); } setAt(i); } }}
              className={`group flex items-center justify-between gap-5 py-5 transition-opacity duration-300 sm:py-6 ${at !== null && at !== i ? "opacity-60" : ""}`}>
              <span className="display min-w-0 break-words pb-1 text-[clamp(1.9rem,5.4vw,4.4rem)] transition-transform duration-500 ease-arrive group-hover:translate-x-4">{t.name}</span>
              <span className="shrink-0 text-right"><span className="block font-semibold">{t.date}</span><span className="soft block">{t.when}</span></span>
            </Link>
          </li>
        ))}
      </ul>
      <motion.div aria-hidden className="pointer-events-none fixed left-0 top-0 z-20 hidden sm:block" style={{ x: sx, y: sy, rotate: tilt }}>
        <AnimatePresence>
          {image && (
            <motion.img key={image} src={photo(image, 480)} alt="" className="absolute -left-36 -top-22 h-44 w-72 max-w-none rounded-xl object-cover"
              initial={{ clipPath: "inset(100% 0 0 0 round 12px)", scale: 1.25 }} animate={{ clipPath: "inset(0% 0 0 0 round 12px)", scale: 1 }} exit={{ clipPath: "inset(0 0 100% 0 round 12px)" }} transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }} />
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
}
