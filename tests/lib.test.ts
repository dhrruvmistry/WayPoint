import { describe, expect, it } from "vitest";
import { distanceKm, flightHours, hoursText, sunPoint } from "@/lib/geo";
import { toCalendar } from "@/lib/ics";
import { LIVERIES } from "@/lib/liveries";
import { convert, readPrice } from "@/lib/money";
import { packingList } from "@/lib/packing";
import { languageOf, LANGUAGES, MEANINGS } from "@/lib/phrases";
import { addDays, placeNames, status, type Leg } from "@/lib/trip";
import { listings, plain } from "@/lib/wikitext";

describe("wikitext", () => {
  const page = `* {{see
| name=[[Ajuda|Ajuda Gardens]] | alt=x | url=http://a.pt | lat=38.7 | long=-9.2
| hours=Daily {{small|x}}09:00 | price={{EUR|2}} | image=File:Top.jpg | wikidata=Q53
| content=One of the '''oldest''' [[gardens]] in {{lang|pt|Lisboa}}<ref>no</ref>&nbsp;today &mdash; see [http://x.y the map].
}}
{{listing | type=eat | name=Cafe | lat= | long= | content=}} {{listing | type=go | name=Port | lat=1 | long=2}} {{sleep | name=Inn}}`;
  it("reads places and leaves out transport and hotels", () => {
    const [a, b, ...rest] = listings(page);
    expect(rest).toEqual([]);
    expect(a).toMatchObject({ kind: "see", name: "Ajuda Gardens", lat: 38.7, lon: -9.2, price: "€2", image: "Top.jpg", wikidata: "Q53" });
    expect(a.about).toBe("One of the oldest gardens in Lisboa today, see the map.");
    expect(b).toMatchObject({ kind: "eat", name: "Cafe", lat: undefined });
  });
  it("survives an unfinished page", () => expect(listings("{{see | name=Half")).toEqual([]));
  it("removes nested templates", () => expect(plain("A {{x|{{y|z}}}} b")).toBe("A b"));
});

describe("prices", () => {
  it.each([
    ["¥600", "JP", 600, "JPY"], ["€12.50, children €6", "PT", 12.5, "EUR"], ["Adults 1,200 baht", "TH", 1200, "THB"], ["US$25", "KH", 25, "USD"],
    ["Free", "FR", 0, "EUR"], ["€110-125", "PT", 110, "EUR"], ["12,50 €", "FR", 12.5, "EUR"], ["₹50, foreigners ₹500", "IN", 50, "INR"],
  ])("reads %s", (text, iso, amount, currency) => expect(readPrice(text, iso)).toEqual({ amount, currency }));
  it("gives up on words", () => expect(readPrice("Varies", "FR")).toBeNull());
  it("converts, and says so when it can't", () => {
    expect(convert(200, "INR", "EUR", { INR: 100, EUR: 0.5 })).toBe(1);
    expect(convert(1, "XXX", "EUR", { EUR: 1 })).toBeNull();
  });
});

describe("the globe", () => {
  it("measures distances", () => expect(distanceKm({ lat: 19.09, lon: 72.87 }, { lat: 51.47, lon: -0.45 })).toBeCloseTo(7200, -2));
  it("puts the sun over the right place", () => {
    const june = sunPoint(new Date("2026-06-21T12:00:00Z")), dec = sunPoint(new Date("2026-12-21T00:00:00Z"));
    expect(june.lat).toBeCloseTo(23.4, 0); expect(Math.abs(june.lon)).toBeLessThan(2);
    expect(dec.lat).toBeCloseTo(-23.4, 0); expect(Math.abs(dec.lon)).toBeGreaterThan(178);
  });
  it("writes flight times", () => { expect(hoursText(flightHours(850))).toBe("1 h 30 min"); expect(hoursText(2)).toBe("2 h"); });
});

const leg = (name: string): Leg => ({ days: 1, city: { name, country: "X", iso: "JP", lat: 0, lon: 0, tz: "UTC", code: "AAA" } });
it("names trips and says when they are", () => {
  expect(placeNames([leg("Rome")])).toBe("Rome");
  expect(placeNames([leg("Rome"), leg("Bari"), leg("Pisa")])).toBe("Rome, Bari and Pisa");
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(["2026-06-10", "2026-06-02", "2026-06-01", "2026-05-30", "2026-05-28"].map((d) => status(d, 3, "2026-06-01"))).toEqual(["In 9 days", "Tomorrow", "Now boarding", "Now boarding", "Landed"]);
});

it("writes a calendar that phones accept", () => {
  const ics = toCalendar({ id: "t", startDate: "2026-06-01", cities: [leg("Kyoto")], plan: { summary: "", packed: [], sources: [], days: [{ title: "", city: 0, stops: [{ id: "a", name: "Tea, at last; 京都の長い名前".repeat(4), kind: "see", lat: 1, lon: 2, start: "23:30", minutes: 90, cost: null, why: "One\nTwo" }] }] } });
  expect(ics).toContain("DTSTART:20260601T233000\r\nDTEND:20260601T235900");
  expect(ics).toContain("Tea\\, at last\\;");
  expect(ics).toContain("One\\nTwo");
  for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});

it("packs for the weather", () => {
  const cold = packingList([{ high: 3, low: -4, rain: 0 }], 4, [], true), hot = packingList([{ high: 33, low: 25, rain: 70 }], 4, [], false, ["Baga Beach"]);
  expect(cold).toContain("Warm coat"); expect(cold).not.toContain("Sunscreen"); expect(cold).toContain("Passport");
  expect(hot).toEqual(expect.arrayContaining(["Sunscreen", "Umbrella", "Swimwear", "Photo ID"])); expect(hot).not.toContain("Warm coat");
});

it("has every phrase in every language", () => {
  for (const l of Object.values(LANGUAGES)) { expect(l.say).toHaveLength(MEANINGS.length); if (l.sound) expect(l.sound).toHaveLength(MEANINGS.length); }
  expect(languageOf("JP")).toBe("ja"); expect(languageOf("BR")).toBe("br"); expect(languageOf("GB")).toBeNull();
});

describe("liveries are readable", () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  it.each(LIVERIES.map((l) => [l.name, l] as const))("%s", (_, l) => {
    expect(contrast(l.ink, l.sky)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(l.paperInk, l.paper)).toBeGreaterThanOrEqual(7);
    expect(contrast(l.actionInk, l.action)).toBeGreaterThanOrEqual(4.5);
  });
});
