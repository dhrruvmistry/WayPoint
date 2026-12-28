// Prints a plan for any city, to judge the planner by eye:  npm run try -- Lisbon 3
import { readFileSync } from "node:fs";
import { client } from "../src/db";
import { getPlaces } from "../src/lib/guide";
import { planCity } from "../src/lib/planner";

const [name = "Lisbon", days = "2"] = process.argv.slice(2);
const row = JSON.parse(readFileSync("public/world/cities.json", "utf8")).find((c: string[]) => c[0] === name);
if (!row) throw new Error(`${name} isn't in the city list.`);
const at = { lat: row[3], lon: row[4] };

async function main() {
  const places = await getPlaces(at);
  console.log(`${places.length} places near ${name}`);
  for (const d of planCity(places, at, { days: Number(days), city: 0, cityName: name, interests: ["Culture", "Food"], pace: "Steady", cost: () => null }))
    console.log(`\n${d.title}\n${d.stops.map((s) => `  ${s.start} ${s.name} (${s.kind})`).join("\n")}`);
}
main().finally(() => client.end());
