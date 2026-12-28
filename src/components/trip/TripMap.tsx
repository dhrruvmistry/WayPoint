"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapLibre, Marker } from "maplibre-gl";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { PALETTES, type Theme } from "@/lib/palette";
import { mapStyle } from "@/lib/map-style";
import type { Point } from "@/lib/geo";
import type { Stop } from "@/lib/trip";

export type MapHandle = { show: (s: Point) => void; tour: (stops: Stop[], onStop: (i: number | null) => void) => () => void };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The day's route on a street map. */
export default function TripMap({ ref, stops, centre, theme, active, onPick, onFail }: { ref: React.Ref<MapHandle>; stops: Stop[]; centre: Point; theme: Theme; active: string | null; onPick: (id: string) => void; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; el: HTMLButtonElement }>());
  const pick = useRef(onPick);
  const [ready, setReady] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => { pick.current = onPick; });

  useEffect(() => {
    let live = true;
    const all = markers.current;
    (async () => {
      try {
        const [lib, style] = await Promise.all([import("maplibre-gl"), mapStyle(theme)]);
        if (!live || !box.current) return;
        lib.setWorkerUrl(`${location.origin}/map/maplibre-gl-worker.mjs`); // copied there by `npm run map-files`
        const m = new lib.Map({ container: box.current, style, center: [centre.lon, centre.lat], zoom: 11.5, attributionControl: { compact: true }, cooperativeGestures: matchMedia("(pointer: coarse)").matches });
        m.addControl(new lib.NavigationControl({ visualizePitch: true }), "bottom-right");
        map.current = m;
        m.on("load", () => {
          // The credits fold into their button once they have been read.
          setTimeout(() => box.current?.querySelector(".maplibregl-compact-show")?.classList.remove("maplibregl-compact-show"), 5000);
          const line = (id: string, color: string, width: number) =>
            m.addLayer({ id, type: "line", source: "route", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": color, "line-width": width } });
          m.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          line("route-edge", PALETTES[theme].page, 8);
          line("route", PALETTES[theme].accent, 4);
          setReady((n) => n + 1);
        });
      } catch { if (live) { setFailed(true); onFail(); } }
    })();
    return () => { live = false; map.current?.remove(); map.current = null; all.clear(); };
    // The map is rebuilt only when the colours change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  const key = stops.map((s) => `${s.id}${s.kind}`).join();
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let live = true;
    (async () => {
      const lib = await import("maplibre-gl");
      if (!live || !map.current) return;
      markers.current.forEach((x) => x.marker.remove());
      markers.current.clear();
      stops.forEach((s, i) => {
        const el = document.createElement("button");
        el.className = "map-pin";
        el.textContent = String(i + 1);
        el.setAttribute("aria-label", `${i + 1}. ${s.name}`);
        el.onclick = () => pick.current(s.id);
        markers.current.set(s.id, { el, marker: new lib.Marker({ element: el }).setLngLat([s.lon, s.lat]).addTo(m) });
      });
      (m.getSource("route") as GeoJSONSource | undefined)?.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: stops.map((s) => [s.lon, s.lat]) } });
      if (stops.length > 1) {
        const b = new lib.LngLatBounds();
        stops.forEach((s) => b.extend([s.lon, s.lat]));
        m.fitBounds(b, { padding: { top: 80, bottom: 70, left: 60, right: 60 }, maxZoom: 15.5, pitch: 0, bearing: 0, duration: calm() ? 0 : 1300 });
      } else {
        const at = stops[0] ?? centre;
        m.easeTo({ center: [at.lon, at.lat], zoom: stops.length ? 14.5 : 11.5, pitch: 0, bearing: 0, duration: calm() ? 0 : 1300 });
      }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, centre.lat, centre.lon]);

  useEffect(() => { markers.current.forEach(({ el }, id) => { el.dataset.active = String(id === active); }); }, [active, key, ready]);

  useImperativeHandle(ref, () => ({
    show: (s) => map.current?.easeTo({ center: [s.lon, s.lat], zoom: Math.max(15, map.current.getZoom()), duration: calm() ? 0 : 900 }),
    /** Moves through the day at street level, one stop after another. */
    tour(list, onStop) {
      const m = map.current;
      if (!m || !list.length) return () => {};
      let i = 0, timer = 0;
      const next = () => {
        if (i >= list.length) { onStop(null); m.easeTo({ pitch: 0, bearing: 0, zoom: 13, duration: 1600 }); return; }
        const s = list[i];
        onStop(i);
        const ms = calm() ? 0 : 3000;
        m.flyTo({ center: [s.lon, s.lat], zoom: 16.4, pitch: calm() ? 0 : 62, bearing: calm() ? 0 : (i * 55) % 360 - 40, duration: ms, curve: 1.35, essential: true });
        i++;
        timer = window.setTimeout(next, ms + 1900);
      };
      next();
      return () => { clearTimeout(timer); m.stop(); m.easeTo({ pitch: 0, bearing: 0, duration: 600 }); onStop(null); };
    },
  }), []);

  return (
    <div className="absolute inset-0">
      <div ref={box} className="h-full w-full" />
      {failed && <p className="absolute inset-0 grid place-items-center p-8 text-center font-semibold">The map didn&apos;t load. Your plan is still here, and the map will be back when you refresh.</p>}
    </div>
  );
}
