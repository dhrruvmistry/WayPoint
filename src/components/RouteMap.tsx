"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapLibre, Marker } from "maplibre-gl";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import type { City } from "@/lib/city";
import type { Point } from "@/lib/geo";
import { mapStyle } from "@/lib/map-style";
import { PALETTES, type Theme } from "@/lib/palette";

export type RouteHandle = { travel: () => Promise<void> };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const RAD = Math.PI / 180;

/** Points along the shortest line over the Earth, with longitudes that never jump at the date line. */
function arc(a: Point, b: Point, steps = 90): [number, number][] {
  const v = ({ lat, lon }: Point) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
  const p = v(a), q = v(b), angle = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
  let last = a.lon;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, s = Math.sin(angle) || 1;
    const m = angle < 1e-4 ? p : p.map((x, k) => (Math.sin((1 - t) * angle) * x + Math.sin(t * angle) * q[k]) / s);
    let lon = Math.atan2(m[1], m[0]) / RAD;
    while (lon - last > 180) lon -= 360;
    while (lon - last < -180) lon += 360;
    last = lon;
    return [lon, Math.atan2(m[2], Math.hypot(m[0], m[1])) / RAD];
  });
}

/** The world with the route drawn on it. `travel` goes along it and down into the last city. */
export default function RouteMap({ ref, stops, theme, inset }: { ref: React.Ref<RouteHandle>; stops: City[]; theme: Theme; inset: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const [ready, setReady] = useState(0);
  const [failed, setFailed] = useState(false);
  const moving = useRef(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const [lib, style] = await Promise.all([import("maplibre-gl"), mapStyle(theme)]);
      if (!live || !box.current) return;
      lib.setWorkerUrl(`${location.origin}/map/maplibre-gl-worker.mjs`);
      const m = new lib.Map({ container: box.current, style, center: [stops[0]?.lon ?? 0, 25], zoom: 1.6, attributionControl: { compact: true }, cooperativeGestures: matchMedia("(pointer: coarse)").matches });
      map.current = m;
      m.on("load", () => {
        m.setProjection({ type: "globe" });
        m.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "route", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": PALETTES[theme].accent, "line-width": 3 } });
        setReady((n) => n + 1);
      });
    })().catch(() => live && setFailed(true));
    return () => { live = false; map.current?.remove(); map.current = null; };
    // Rebuilt only when the theme changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  const key = stops.map((s) => `${s.lat},${s.lon}`).join();
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || moving.current) return;
    let raf = 0, live = true;
    const pins: Marker[] = [];
    const line = stops.slice(1).flatMap((s, i) => arc(stops[i], s));
    void import("maplibre-gl").then((lib) => {
      if (!live) return;
      stops.forEach((s, i) => {
        const el = document.createElement("div");
        el.className = "map-pin grid place-items-center";
        el.textContent = i ? String(i) : "";
        if (!i) el.style.cssText = "width:.8rem;height:.8rem";
        pins.push(new lib.Marker({ element: el }).setLngLat([s.lon, s.lat]).addTo(m));
      });
      const b = new lib.LngLatBounds();
      line.forEach((p) => b.extend(p));
      const wide = innerWidth >= 1024 && inset;
      if (line.length) m.fitBounds(b, { padding: { top: 90, bottom: 90, right: 90, left: wide ? 560 : 60 }, maxZoom: 6, duration: calm() ? 0 : 1600 });
    });
    const start = performance.now();
    const draw = (now: number) => {
      const t = calm() ? 1 : Math.min(1, Math.max(0, now - start - 350) / 1500), e = 1 - (1 - t) ** 3;
      (m.getSource("route") as GeoJSONSource | undefined)?.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line.slice(0, Math.max(2, Math.ceil(line.length * e))) } });
      if (t < 1) raf = requestAnimationFrame(draw);
    };
    if (line.length) raf = requestAnimationFrame(draw);
    return () => { live = false; cancelAnimationFrame(raf); pins.forEach((p) => p.remove()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  useImperativeHandle(ref, () => ({
    async travel() {
      const m = map.current;
      if (!m || !ready || calm()) return;
      moving.current = true;
      m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
      for (const s of stops.slice(1)) {
        if (map.current !== m) return;
        m.flyTo({ center: [s.lon, s.lat], zoom: 13.6, pitch: 50, bearing: -18, duration: 5200, curve: 1.35, essential: true });
        await new Promise((done) => setTimeout(done, 5900));
      }
      moving.current = false;
    },
  }), [stops, ready]);

  return (
    <div className="absolute inset-0">
      <div ref={box} className="h-full w-full" />
      {failed && <p className="soft absolute bottom-4 right-4">The map didn&apos;t load. You can still plan your trip.</p>}
    </div>
  );
}
