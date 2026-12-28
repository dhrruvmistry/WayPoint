"use client";
import { useEffect, useImperativeHandle, useRef } from "react";
import { loadCities } from "@/lib/city";
import type { Point } from "@/lib/geo";
import { useLivery } from "@/lib/livery-store";
import type { GlobeScene, Telemetry } from "@/scene/globe";

export type GlobeHandle = { scene: GlobeScene | null };
type Props = { ref: React.Ref<GlobeHandle>; onReady: (scene: GlobeScene) => void; onFail: () => void; onTelemetry: (t: Telemetry) => void; onPick: (p: Point) => void; onArrive: () => void };

/** The 3D world. three.js loads on its own, after the words on the page. */
export default function Globe({ ref, onReady, onFail, ...events }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const scene = useRef<GlobeScene | null>(null);
  const latest = useRef({ ...events, onReady, onFail });
  const livery = useLivery();
  const paint = useRef(livery);
  useEffect(() => { latest.current = { ...events, onReady, onFail }; });
  useImperativeHandle(ref, () => ({ get scene() { return scene.current; } }), []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [{ GlobeScene, loadLand }, cities] = await Promise.all([import("@/scene/globe"), loadCities()]);
        const land = await loadLand();
        if (!live || !canvas.current || !labels.current) return;
        scene.current = new GlobeScene(canvas.current, labels.current, land, cities, paint.current, {
          onTelemetry: (t) => latest.current.onTelemetry(t), onPick: (p) => latest.current.onPick(p), onArrive: () => latest.current.onArrive(),
        }, matchMedia("(prefers-reduced-motion: reduce)").matches);
        latest.current.onReady(scene.current);
      } catch (error) {
        console.warn("The globe can't run here.", error);
        if (live) latest.current.onFail();
      }
    })();
    return () => { live = false; scene.current?.dispose(); scene.current = null; };
  }, []);
  useEffect(() => { paint.current = livery; scene.current?.setLivery(livery); }, [livery]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden">
      <canvas ref={canvas} className="h-full w-full cursor-grab touch-none active:cursor-grabbing" role="img" aria-label="A globe with a jet flying over it. Drag to turn it, or tap a place to go there." />
      <div ref={labels} aria-hidden className="pointer-events-none absolute inset-0" />
    </div>
  );
}
