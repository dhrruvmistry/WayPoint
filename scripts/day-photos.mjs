// Keeps the photos of the sample days with the site, as small files:  node scripts/day-photos.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const file = "src/data/days.json", days = JSON.parse(readFileSync(file, "utf8")), left = Object.values(days).flat().filter((s) => s.src.startsWith("http"));
mkdirSync("public/photos/days", { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function work() {
  for (let s; (s = left.shift()); ) {
    let r;
    for (let i = 0; i < 5; i++) { r = await fetch(s.src, { headers: { "User-Agent": "trip-planner/1.0" } }); if (r.ok) break; await wait(6000); }
    if (!r.ok) { console.log("missed", s.name, r.status); continue; }
    const image = Buffer.from(await r.arrayBuffer()), at = `/photos/days/${s.id}`;
    await Promise.all([[1920, ""], [960, "-small"]].map(([w, end]) => sharp(image).resize({ width: w, withoutEnlargement: true }).webp({ quality: 70 }).toFile(`public${at}${end}.webp`)));
    s.src = `${at}.webp`; s.small = `${at}-small.webp`;
    writeFileSync(file, JSON.stringify(days, null, 1));
  }
}
await Promise.all([work(), work(), work()]);
