// Plans the sample days on the home page and saves them:  npm run days -- Venice Kyoto  (no names means all)
import { readFileSync, writeFileSync } from "node:fs";
import { client } from "../src/db";
import { makeDay } from "../src/lib/day";
import { DESTINATIONS } from "../src/lib/destinations";

/** Sights whose photo doesn't work across a whole screen. */
const SKIP: Record<string, string[]> = {
  Venice: ["Museo Diocesano", "Palazzo Da Mula"],
  Istanbul: ["Arap Camii", "İstanbul Modern", "Crimean Memorial Church", "Pera Museum", "Aynalıkavak Pavilion", "Miniaturk"],
  Lisbon: ["Praça Marquês de Pombal"],
  Singapore: ["Armenian Church"],
};

async function main() {
  const cities = JSON.parse(readFileSync("public/world/cities.json", "utf8")) as [string, string, string, number, number][];
  const wanted = process.argv.slice(2);
  const out = JSON.parse(readFileSync("src/data/days.json", "utf8")) as Record<string, unknown>;
  for (const d of DESTINATIONS.filter((x) => !wanted.length || wanted.includes(x.name))) {
    const c = cities.find((x) => x[0] === d.name && x[1] === d.country) ?? cities.find((x) => x[0] === d.name);
    const day = c && (await makeDay({ name: d.name, lat: c[3], lon: c[4] }, SKIP[d.name]).catch((e) => { console.log(d.name, String(e)); return null; }));
    if (day) { out[d.name] = day; writeFileSync("src/data/days.json", JSON.stringify(out, null, 1)); }
    console.log(d.name, day?.map((s) => `${s.start} ${s.name}`) ?? "left as it was");
    await new Promise((r) => setTimeout(r, 4000)); // Wikimedia asks for patience
  }
}
main().finally(() => client.end());
