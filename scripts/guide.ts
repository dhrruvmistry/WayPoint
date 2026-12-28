/**
 * Loads every place in Wikivoyage into the database, so planning never waits on another site.
 *   curl -O https://dumps.wikimedia.org/enwikivoyage/latest/enwikivoyage-latest-pages-articles.xml.bz2
 *   npm run guide -- enwikivoyage-latest-pages-articles.xml.bz2
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { sql } from "drizzle-orm";
import { client, db } from "../src/db";
import { places } from "../src/db/schema";
import { listings, type Listing } from "../src/lib/wikitext";

const file = process.argv[2];
if (!file) throw new Error("Pass the path of the Wikivoyage dump.");
const AGENT = "WayPoint-trip-planner/1.0";
const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

async function read() {
  const found: (Listing & { page: string })[] = [];
  const lines = createInterface({ input: spawn("bzcat", [file]).stdout, crlfDelay: Infinity });
  let title = "", article = false, text: string[] | null = null;
  for await (const line of lines) {
    if (text) {
      const end = line.indexOf("</text>");
      text.push(end < 0 ? line : line.slice(0, end));
      if (end < 0) continue;
      if (article) for (const l of listings(decode(text.join("\n")))) found.push({ ...l, page: title });
      text = null;
      continue;
    }
    const t = /<title>(.*)<\/title>/.exec(line);
    if (t) title = decode(t[1]);
    const ns = /<ns>(\d+)<\/ns>/.exec(line);
    if (ns) article = ns[1] === "0";
    const s = /<text[^>]*[^/]>(.*)/.exec(line);
    if (s) {
      if (s[1].includes("</text>")) continue;
      text = [s[1]];
    }
  }
  return found;
}

type Fact = [fame: number, lat?: number, lon?: number];
/** Fame is how many Wikipedia languages cover a place. Kept in a file, so a stopped run carries on where it left off. */
async function facts(ids: string[]) {
  const cache = `${file}.facts.json`;
  const known: Record<string, Fact> = existsSync(cache) ? JSON.parse(readFileSync(cache, "utf8")) : {};
  const todo = ids.filter((i) => !(i in known));
  const SIZE = 700;
  const batches = Array.from({ length: Math.ceil(todo.length / SIZE) }, (_, i) => todo.slice(i * SIZE, (i + 1) * SIZE));
  let done = 0;
  const work = async () => {
    for (let b = batches.shift(); b; b = batches.shift()) {
      const query = `SELECT ?i ?n (SAMPLE(?c) AS ?at) WHERE { VALUES ?i { ${b.map((i) => `wd:${i}`).join(" ")} } ?i wikibase:sitelinks ?n . OPTIONAL { ?i wdt:P625 ?c } } GROUP BY ?i ?n`;
      for (let tries = 0; tries < 6; tries++) {
        const r = await fetch("https://query.wikidata.org/sparql?format=json", {
          method: "POST", headers: { "user-agent": AGENT, accept: "application/sparql-results+json", "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ query }),
        }).catch(() => null);
        if (r?.ok) {
          b.forEach((i) => (known[i] = [0]));
          for (const x of (await r.json()).results.bindings) {
            const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/.exec(x.at?.value ?? "");
            known[x.i.value.split("/").pop()] = m ? [+x.n.value, +m[2], +m[1]] : [+x.n.value];
          }
          break;
        }
        await new Promise((ok) => setTimeout(ok, 1000 * Number(r?.headers.get("retry-after") || 5 * (tries + 1))));
      }
      writeFileSync(cache, JSON.stringify(known));
      if (++done % 10 === 0) console.log(`  facts: ${done} batches done, ${batches.length} to go`);
    }
  };
  await Promise.all([work(), work()]);
  return known;
}

async function main() {
  const raw = await read();
  const ids = [...new Set(raw.map((l) => l.wikidata).filter((i): i is string => /^Q\d+$/.test(i ?? "")))];
  console.log(`${raw.length} places listed, ${ids.length} of them on Wikidata`);
  const known = await facts(ids);
  const seen = new Set<string>();
  const rows: (typeof places.$inferInsert)[] = [];
  for (const l of raw) {
    const [fame = 0, lat, lon] = known[l.wikidata ?? ""] ?? [];
    const at = l.lat && l.lon ? [l.lat, l.lon] : lat !== undefined && lon !== undefined ? [lat, lon] : null;
    if (!at || Math.abs(at[0]) > 90 || Math.abs(at[1]) > 180) continue;
    if (/permanently closed|closed permanently|temporarily closed|closed for renovation/i.test(`${l.hours} ${l.about}`)) continue;
    const id = `${l.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 50)}-${Math.round(at[0] * 200)}-${Math.round(at[1] * 200)}`;
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      id, name: l.name, kind: l.kind, lat: at[0], lon: at[1], about: l.about.slice(0, 600), fame, page: l.page, price: l.price || null, hours: l.hours || null,
      address: l.address || null, image: l.image || null, url: /^https?:\/\//.test(l.url ?? "") && l.url!.length < 300 ? l.url : null,
    });
  }
  console.log(`${rows.length} have coordinates. Saving.`);
  await db.execute(sql`truncate ${places}`);
  for (let i = 0; i < rows.length; i += 1500) await db.insert(places).values(rows.slice(i, i + 1500));
  console.log("Saved.");
}
main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => client.end());
