import type { StyleSpecification } from "maplibre-gl";
import type { Livery } from "./liveries";

const mix = (a: string, b: string, t: number) => {
  const n = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
};

/** Repaints a plain street map in the livery's colours. */
export async function mapStyle(l: Livery): Promise<StyleSpecification> {
  const style: StyleSpecification = await fetch("https://tiles.openfreemap.org/styles/liberty").then((r) => { if (!r.ok) throw new Error("map"); return r.json(); });
  const dark = l.id === "rainbow";
  const ground = l.paper, ink = l.paperInk;
  const water = dark ? l.stripes[3] : l.sea;
  style.layers = style.layers.filter((x) => !/poi|shield|oneway|hillshade|natural_earth|one_way/.test(x.id)).map((layer) => {
    const id = `${layer.id} ${"source-layer" in layer ? layer["source-layer"] : ""}`;
    const x = structuredClone(layer) as typeof layer & { paint?: Record<string, unknown>; layout?: Record<string, unknown> };
    const p: Record<string, unknown> = (x.paint = { ...x.paint } as never);
    if (x.type === "background") p["background-color"] = ground;
    if (x.type === "fill") {
      delete p["fill-pattern"];
      p["fill-color"] = /water/.test(id) ? water : /park|wood|grass|landcover|cemetery|pitch/.test(id) ? mix(ground, l.stripes[2] === ground ? l.stripes[0] : l.stripes[dark ? 2 : 0], 0.2) : /building/.test(id) ? mix(ground, ink, 0.1) : mix(ground, ink, 0.035);
      if (!/water/.test(id)) p["fill-opacity"] = 1;
      delete p["fill-outline-color"];
    }
    if (x.type === "fill-extrusion") { p["fill-extrusion-color"] = mix(ground, ink, 0.13); p["fill-extrusion-opacity"] = 0.92; }
    if (x.type === "line") p["line-color"] = /waterway/.test(id) ? water : /casing/.test(id) ? mix(ground, ink, 0.2) : /boundary/.test(id) ? mix(ground, ink, 0.5) : /rail/.test(id) ? mix(ground, ink, 0.3) : /motorway|trunk|primary/.test(id) ? mix(ground, ink, 0.2) : mix(ground, ink, 0.13);
    if (x.type === "symbol") {
      p["text-color"] = /water/.test(id) ? mix(water, ink, 0.75) : mix(ground, ink, /place|label_/.test(id) ? 0.95 : 0.72);
      p["text-halo-color"] = /water/.test(id) ? water : ground;
      p["text-halo-width"] = 1.3;
    }
    return x;
  });
  return style;
}
