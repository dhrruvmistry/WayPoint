import type { Interest } from "./trip";

type Day = { high: number; low: number; rain: number };
/** What to bring, worked out from the weather, the length of the trip and what's planned. */
export function packingList(weather: Day[], days: number, interests: readonly Interest[], abroad: boolean, names: string[] = []) {
  const sets = Math.min(days, 7);
  const list = [abroad ? "Passport" : "Photo ID", "Bank card and some cash", "Phone charger", "Toothbrush and wash bag", `${sets} sets of underwear and socks`, `${Math.min(days, 6)} tops`, `${Math.max(1, Math.ceil(days / 3))} pairs of trousers or shorts`, "Comfortable walking shoes"];
  if (abroad) list.push("Plug adapter", "Travel insurance details");
  if (weather.length) {
    const high = Math.max(...weather.map((w) => w.high)), low = Math.min(...weather.map((w) => w.low));
    if (high >= 24) list.push("Sunscreen", "Sunglasses", "Hat");
    if (high >= 30) list.push("Refillable water bottle");
    if (low < 14) list.push("Jumper or fleece");
    if (low < 7) list.push("Warm coat");
    if (low < 2) list.push("Gloves and a woolly hat", "Thermal layer");
    if (weather.some((w) => w.rain >= 40)) list.push("Rain jacket", "Umbrella");
  }
  const text = names.join(" ");
  if (/beach|swim|pool|hot spring|onsen|snorkel/i.test(text)) list.push("Swimwear", "Quick-dry towel");
  if (/temple|mosque|church|cathedral|shrine|monaster/i.test(text)) list.push("Clothes that cover shoulders and knees");
  if (/hik|trail|mountain|trek/i.test(text) || interests.includes("Nature")) list.push("Small day bag");
  if (interests.includes("Nightlife")) list.push("Something smart for the evening");
  return list;
}
