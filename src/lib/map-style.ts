import type { StyleSpecification } from "maplibre-gl";
import { PALETTES, type Theme } from "./palette";

const mix = (a: string, b: string, t: number) => {
  const n = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
};

/** A plain street map in the site's own colours. */
export async function mapStyle(theme: Theme): Promise<StyleSpecification> {
  const style: StyleSpecification = await fetch("https://tiles.openfreemap.org/styles/liberty").then((r) => { if (!r.ok) throw new Error("map"); return r.json(); });
  const { page: ground, ink, water, park } = PALETTES[theme];
  style.layers = style.layers.filter((x) => !/poi|shield|oneway|hillshade|natural_earth|one_way/.test(x.id)).map((layer) => {
    const id = `${layer.id} ${"source-layer" in layer ? layer["source-layer"] : ""}`;
    const x = structuredClone(layer) as typeof layer & { paint?: Record<string, unknown> };
    const p: Record<string, unknown> = (x.paint = { ...x.paint } as never);
    if (x.type === "background") p["background-color"] = ground;
    if (x.type === "fill") {
      delete p["fill-pattern"];
      delete p["fill-outline-color"];
      p["fill-color"] = /water/.test(id) ? water : /park|wood|grass|landcover|cemetery|pitch/.test(id) ? park : mix(ground, ink, /building/.test(id) ? 0.08 : 0.03);
      p["fill-opacity"] = 1;
    }
    if (x.type === "fill-extrusion") { p["fill-extrusion-color"] = mix(ground, ink, 0.12); p["fill-extrusion-opacity"] = 0.92; }
    if (x.type === "line") p["line-color"] = /waterway/.test(id) ? water : mix(ground, ink, /casing/.test(id) ? 0.17 : /boundary/.test(id) ? 0.3 : /rail/.test(id) ? 0.25 : /motorway|trunk|primary/.test(id) ? 0.17 : 0.11);
    if (x.type === "symbol") {
      p["text-color"] = /water/.test(id) ? mix(water, ink, 0.7) : mix(ground, ink, /place|label_/.test(id) ? 0.9 : 0.65);
      p["text-halo-color"] = /water/.test(id) ? water : ground;
      p["text-halo-width"] = 1.2;
    }
    return x;
  });
  return style;
}
