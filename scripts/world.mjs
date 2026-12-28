// Builds the globe's files in public/world from public-domain data:
// Natural Earth (countries, cities) and OurAirports (airport codes).
//   node scripts/world.mjs <populated_places_simple.geojson> <airports.csv>
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import earcut, { flatten } from "earcut";
import tzlookup from "tz-lookup";
import { feature, mesh, neighbors } from "topojson-client";
import { presimplify, quantile, simplify } from "topojson-simplify";

const [placesFile, airportsFile] = process.argv.slice(2);
if (!airportsFile) throw new Error("Pass the places file and the airports file.");
const OUT = new URL("../public/world/", import.meta.url);
const atlas = (n) => JSON.parse(readFileSync(new URL(`../node_modules/world-atlas/${n}`, import.meta.url)));

/* Land: each country cut into triangles small enough to follow the curve of the globe. */
const pre = presimplify(atlas("countries-50m.json"));
const topo = simplify(pre, quantile(pre, 0.42));
const countries = feature(topo, topo.objects.countries).features;
// Touching countries never share a colour.
const tone = [];
neighbors(topo.objects.countries.geometries).forEach((near, i) => {
  const used = new Set(near.map((n) => tone[n]));
  const free = [0, 1, 2, 3, 4].map((k) => (k + i) % 4).concat(4).find((k) => !used.has(k));
  tone[i] = free ?? 0;
});
const verts = [], tones = [], tris = [];
const MAX = 5;

countries.forEach((country, c) => {
  if (!country.geometry) return;
  const polys = country.geometry.type === "Polygon" ? [country.geometry.coordinates] : country.geometry.coordinates;
  for (const rings of polys) {
    if (rings[0].length < 4) continue;
    const { vertices, holes, dimensions } = flatten(rings);
    const index = new Map();
    const add = (x, y) => {
      const key = `${x.toFixed(4)},${y.toFixed(4)}`;
      if (!index.has(key)) { index.set(key, verts.length / 2); verts.push(x, y); tones.push(tone[c]); }
      return index.get(key);
    };
    const split = (a, b, d, depth = 0) => {
      const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      const e = [len(a, b), len(b, d), len(d, a)];
      const m = Math.max(...e);
      if (m <= MAX || depth > 14) { tris.push(add(...a), add(...b), add(...d)); return; }
      const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (m === e[0]) { const k = mid(a, b); split(a, k, d, depth + 1); split(k, b, d, depth + 1); }
      else if (m === e[1]) { const k = mid(b, d); split(a, b, k, depth + 1); split(a, k, d, depth + 1); }
      else { const k = mid(d, a); split(a, b, k, depth + 1); split(k, b, d, depth + 1); }
    };
    const at = (i) => [vertices[i * 2], vertices[i * 2 + 1]];
    const t = earcut(vertices, holes, dimensions);
    for (let i = 0; i < t.length; i += 3) split(at(t[i]), at(t[i + 1]), at(t[i + 2]));
  }
});

/* Coastlines, which become the cut edge of the land. */
const coast = mesh(topo, topo.objects.countries, (a, b) => a === b).coordinates;
const coastPoints = [];
for (const line of coast) for (let i = 1; i < line.length; i++) {
  const [a, b] = [line[i - 1], line[i]];
  if (Math.abs(a[0] - b[0]) > 180 || (Math.abs(a[0]) > 179.9 && Math.abs(b[0]) > 179.9)) continue;
  const n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / MAX));
  for (let k = 0; k < n; k++) for (const s of [k / n, (k + 1) / n]) coastPoints.push(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s);
}

const deg = (list) => Int16Array.from(list, (v) => Math.round(v * 180)); // 1/180 of a degree, about 600 m
const head = Uint32Array.from([verts.length / 2, tris.length, coastPoints.length / 2]);
const parts = [head, Uint32Array.from(tris), deg(verts), deg(coastPoints), Uint8Array.from(tones)];
writeFileSync(new URL("land.bin", OUT), Buffer.concat(parts.map((p) => Buffer.from(p.buffer))));
copyFileSync(new URL("../node_modules/world-atlas/countries-110m.json", import.meta.url), new URL("countries.json", OUT));

/* Cities, each with its time zone and nearest big airport's code. */
const csv = readFileSync(airportsFile, "utf8").split("\n");
const row = (line) => [...line.matchAll(/("([^"]|"")*"|[^,]*)(,|$)/g)].map((m) => m[1].replace(/^"|"$/g, ""));
const cols = row(csv[0]);
const col = Object.fromEntries(cols.map((c, i) => [c, i]));
const airports = csv.slice(1).filter(Boolean).map(row)
  .filter((r) => r[col.iata_code]?.length === 3 && r[col.scheduled_service] === "yes" && /large|medium/.test(r[col.type]))
  .map((r) => ({ code: r[col.iata_code], lat: +r[col.latitude_deg], lon: +r[col.longitude_deg], large: r[col.type] === "large_airport", town: r[col.municipality] }));
const km = (a, b) => {
  const r = Math.PI / 180, s = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(s));
};
// Metropolitan codes where the nearest airport isn't the one people know.
const KNOWN = { London: "LHR", Paris: "CDG", "New York": "JFK", Tokyo: "HND", Rome: "FCO", Milan: "MXP", Chicago: "ORD", "Buenos Aires": "EZE", Osaka: "KIX", Kyoto: "KIX", Seoul: "ICN", Shanghai: "PVG", Beijing: "PEK", Moscow: "SVO", Istanbul: "IST", Bangkok: "BKK", Dubai: "DXB", Washington: "IAD", "Los Angeles": "LAX", "San Francisco": "SFO", "Rio de Janeiro": "GIG", "São Paulo": "GRU", Berlin: "BER", Stockholm: "ARN", Montréal: "YUL", Toronto: "YYZ", Dallas: "DFW", Houston: "IAH", Tehran: "IKA", Taipei: "TPE", Reykjavík: "KEF", Melbourne: "MEL", Barcelona: "BCN" };
const codeFor = (p) => {
  if (KNOWN[p.name]) return KNOWN[p.name];
  let best = null, score = Infinity;
  for (const a of airports) {
    if (Math.abs(a.lat - p.lat) > 2.5) continue;
    const d = km(p, a) - (a.large ? 35 : 0) - (a.town?.startsWith(p.name) ? 25 : 0);
    if (d < score) { score = d; best = a; }
  }
  return score < 180 ? best.code : "";
};

const RENAME = { "United States of America": "United States", "Republic of Korea": "South Korea", "United Republic of Tanzania": "Tanzania", "Hong Kong S.A.R.": "Hong Kong", "Macao S.A.R": "Macau", Czechia: "Czech Republic" };
const CITY = { "New Delhi": null, "Washington, D.C.": "Washington", Reykjavik: "Reykjavík", Bombay: "Mumbai" };
const seen = new Set();
const cities = [];
const add = (name, country, iso, lat, lon, pop) => {
  if (name in CITY) name = CITY[name] ?? name;
  iso = iso.length === 2 ? iso : { Kosovo: "XK", Taiwan: "TW", "Northern Cyprus": "CY", Somaliland: "SO", France: "FR", Norway: "NO" }[country] ?? "";
  const key = `${name}|${iso}`;
  if (seen.has(key)) return;
  seen.add(key);
  const p = { name, lat: +lat.toFixed(3), lon: +lon.toFixed(3) };
  cities.push([name, RENAME[country] ?? country, iso, p.lat, p.lon, Math.round(pop / 1000), tzlookup(p.lat, p.lon), codeFor(p)]);
};
// Small places people do travel to, which a list by population leaves out.
const EXTRA = [["Ubud","Indonesia","ID",-8.507,115.263],["Santorini","Greece","GR",36.393,25.461],["Mykonos","Greece","GR",37.445,25.328],["Queenstown","New Zealand","NZ",-45.031,168.663],["Panaji","India","IN",15.491,73.828],["Udaipur","India","IN",24.585,73.712],["Leh","India","IN",34.164,77.585],["Rishikesh","India","IN",30.087,78.268],["Munnar","India","IN",10.089,77.06],["Hoi An","Vietnam","VN",15.88,108.338],["Luang Prabang","Laos","LA",19.886,102.135],["Siem Reap","Cambodia","KH",13.362,103.86],["Phuket","Thailand","TH",7.88,98.392],["Banff","Canada","CA",51.178,-115.571],["Hallstatt","Austria","AT",47.562,13.649],["Interlaken","Switzerland","CH",46.686,7.863],["Zermatt","Switzerland","CH",46.02,7.749],["Lucerne","Switzerland","CH",47.05,8.309],["Bruges","Belgium","BE",51.209,3.225],["Galway","Ireland","IE",53.271,-9.057],["Dubrovnik","Croatia","HR",42.65,18.094],["Split","Croatia","HR",43.508,16.44],["Kotor","Montenegro","ME",42.425,18.771],["Tromsø","Norway","NO",69.649,18.956],["Positano","Italy","IT",40.628,14.485],["Siena","Italy","IT",43.318,11.331],["Granada","Spain","ES",37.177,-3.599],["Funchal","Portugal","PT",32.65,-16.908],["Cusco","Peru","PE",-13.517,-71.979],["San Pedro de Atacama","Chile","CL",-22.911,-68.2],["Ushuaia","Argentina","AR",-54.802,-68.303],["Tulum","Mexico","MX",20.211,-87.466],["Oaxaca","Mexico","MX",17.06,-96.725],["Cartagena","Colombia","CO",10.391,-75.479],["Zanzibar City","Tanzania","TZ",-6.165,39.199],["Chefchaouen","Morocco","MA",35.169,-5.264],["Petra","Jordan","JO",30.322,35.479],["Male","Maldives","MV",4.175,73.509],["Papeete","French Polynesia","PF",-17.535,-149.57],["Honolulu","United States","US",21.307,-157.858],["Hakone","Japan","JP",35.232,139.107],["Nara","Japan","JP",34.685,135.805],["Kanazawa","Japan","JP",36.561,136.656]];
for (const e of EXTRA) add(...e, 60000);
for (const { properties: p } of JSON.parse(readFileSync(placesFile)).features) {
  if (p.pop_max < 230000 && !/capital$/i.test(p.featurecla) && p.adm0cap !== 1) continue;
  add(p.name, p.adm0name, p.iso_a2, p.latitude, p.longitude, p.pop_max);
}
cities.sort((a, b) => b[5] - a[5]);
writeFileSync(new URL("cities.json", OUT), JSON.stringify(cities));
console.log({ countries: countries.length, vertices: head[0], triangles: head[1] / 3, coast: head[2] / 2, cities: cities.length });
