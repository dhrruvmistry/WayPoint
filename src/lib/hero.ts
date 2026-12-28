import type { StyleSpecification } from "maplibre-gl";

type HeroCity = { name: string; lat: number; lon: number; tiles: string; credit: string; href: string };
const wms = (url: string, layer: string) => `${url}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${layer}&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=image/jpeg`;

/** Cities whose governments give away sharp aerial photos. */
export const HERO: HeroCity[] = [
  { name: "Barcelona", lat: 41.3953, lon: 2.1655, tiles: wms("https://geoserveis.icgc.cat/servei/catalunya/orto-territorial/wms", "ortofoto_color_vigent"), credit: "ICGC", href: "https://www.icgc.cat" },
  { name: "Amsterdam", lat: 52.3702, lon: 4.8876, tiles: wms("https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0", "Actueel_orthoHR"), credit: "PDOK, Beeldmateriaal Nederland", href: "https://www.pdok.nl" },
  { name: "Paris", lat: 48.8738, lon: 2.295, tiles: wms("https://data.geopf.fr/wms-r/wms", "ORTHOIMAGERY.ORTHOPHOTOS"), credit: "IGN, BD ORTHO", href: "https://geoservices.ign.fr" },
  { name: "Vienna", lat: 48.2062, lon: 16.365, tiles: "https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg", credit: "basemap.at", href: "https://basemap.at" },
];

export const photoStyle = (c: HeroCity): StyleSpecification => ({
  version: 8,
  sources: { photo: { type: "raster", tiles: [c.tiles], tileSize: c.tiles.includes("{z}") ? 256 : 512, maxzoom: 19 } },
  layers: [{ id: "photo", type: "raster", source: "photo", paint: { "raster-fade-duration": 0 } }],
});

/** The street map as raw data: streets in red, water in green, buildings and parks in blue. The shader picks the colours. */
export const dataStyle = (): StyleSpecification => {
  const street = (id: string, classes: string[], width: number, opacity: number) => ({
    id, type: "line" as const, source: "map", "source-layer": "transportation", filter: ["match", ["get", "class"], classes, true, false] as never,
    layout: { "line-cap": "round" as const, "line-join": "round" as const }, paint: { "line-color": "#f00", "line-width": width, "line-opacity": opacity },
  });
  const area = (id: string, color: string) => ({ id, type: "fill" as const, source: "map", "source-layer": id, paint: { "fill-color": color } });
  return {
    version: 8,
    sources: { map: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
    layers: [
      { id: "ground", type: "background", paint: { "background-color": "#000" } },
      area("landcover", "#00005a"), area("park", "#00005a"), area("water", "#0f0"), area("building", "#00f"),
      street("paths", ["path", "pedestrian"], 1.1, 0.35), street("lanes", ["service", "track"], 1.1, 0.4), street("streets", ["minor"], 2.4, 0.7),
      street("avenues", ["tertiary", "secondary"], 4, 0.9), street("boulevards", ["primary", "trunk", "motorway"], 6, 1),
    ],
  };
};
