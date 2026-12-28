import { describe, expect, it } from "vitest";
import { distanceKm } from "@/lib/geo";
import { planCity, schedule, shortestOrder, toStop, withoutTwins, worth, type Place } from "@/lib/planner";

const place = (id: string, kind: Place["kind"], lat: number, lon: number, fame = 0, about = "A place."): Place =>
  ({ id, name: id, kind, lat, lon, about, fame, page: "Test", price: null, hours: null, address: null, url: null, image: null });
const centre = { lat: 40, lon: 10 };
// Two parts of town, 9 km apart, each with sights and food
const town = [0, 0.08].flatMap((d, k) => [
  ...Array.from({ length: 6 }, (_, i) => place(`sight-${k}-${i}`, "see", 40 + d + i * 0.002, 10 + (i % 3) * 0.003, 40 - i)),
  ...Array.from({ length: 5 }, (_, i) => place(`cafe-${k}-${i}`, "eat", 40 + d + i * 0.003, 10.002)),
  place(`bar-${k}`, "drink", 40 + d, 10.004, 0, "A cocktail bar."),
]);
const plan = (o = {}) => planCity(town, centre, { days: 2, city: 0, cityName: "Test", interests: ["Culture"], pace: "Steady", cost: () => null, ...o });
const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3);

describe("planCity", () => {
  it("never repeats a place", () => {
    const ids = plan({ days: 3 }).flatMap((d) => d.stops.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("keeps each day in one part of town", () => {
    for (const d of plan()) for (const s of d.stops) expect(distanceKm(s, d.stops[0])).toBeLessThan(5);
  });
  it("gives each day lunch and dinner, and a bar only for people who like nightlife", () => {
    for (const d of plan()) expect(d.stops.filter((s) => s.kind === "eat")).toHaveLength(2);
    expect(plan().flatMap((d) => d.stops).some((s) => s.kind === "drink")).toBe(false);
    expect(plan({ interests: ["Nightlife"] })[0].stops.at(-1)!.kind).toBe("drink");
  });
  it("doesn't send anyone to the city itself", () => expect(plan({ cityName: "sight-0-0" }).flatMap((d) => d.stops).some((s) => s.name === "sight-0-0")).toBe(false));
  it("leaves open days when a town runs out of places", () => {
    const days = plan({ days: 9 });
    expect(days).toHaveLength(9);
    expect(days.at(-1)).toMatchObject({ title: "A free day in Test", stops: [] });
  });
  it("copes with nowhere at all", () => expect(planCity([], centre, { days: 1, city: 0, cityName: "Test", interests: [], pace: "Easy", cost: () => null })[0].stops).toEqual([]));
});

describe("schedule", () => {
  it("leaves time to travel and never runs backwards", () => {
    for (const d of plan({ pace: "Packed" })) d.stops.reduce((a, b) => { expect(minutes(b.start)).toBeGreaterThanOrEqual(Math.min(1425, minutes(a.start) + a.minutes)); return b; });
  });
  it("puts lunch at noon or later and dinner in the evening", () => {
    const [lunch, dinner] = plan()[0].stops.filter((s) => s.kind === "eat");
    expect(minutes(lunch.start)).toBeGreaterThanOrEqual(720);
    expect(minutes(dinner.start)).toBeGreaterThanOrEqual(1110);
  });
  it("stays inside the day however long the list", () => {
    const long = Array.from({ length: 16 }, (_, i) => ({ ...toStop(place(`x${i}`, "do", 40, 10), null), minutes: 300 }));
    for (const s of schedule(long)) expect(s.start).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
  });
});

it("walks stops in a sensible order", () => {
  const line = [3, 0, 2, 1, 4].map((i) => ({ lat: 40, lon: 10 + i / 100 }));
  const lons = shortestOrder(line).map((p) => p.lon);
  expect([lons, [...lons].reverse()]).toContainEqual([...lons].sort((a, b) => a - b));
});
it("ranks a famous place above an unknown one, and interests above neither", () => {
  expect(worth(place("Museum", "see", 0, 0, 80), [])).toBeGreaterThan(worth(place("Museum", "see", 0, 0, 1), []));
  expect(worth(place("Museum", "see", 0, 0, 5), ["Museums"])).toBeGreaterThan(worth(place("Museum", "see", 0, 0, 5), []));
});

it("lists a place once even when the guide has it under two names", () => {
  const twins = [place("Kinkaku-ji Temple", "see", 35, 135, 50), place("Kinkaku-ji", "see", 35.001, 135), place("Kinkaku-ji", "see", 36, 135), place("The Garden", "see", 35, 135), place("Museum", "see", 35, 135)];
  expect(withoutTwins(twins).map((p) => p.lat)).toEqual([35, 36, 35, 35]);
});

it("keeps Edinburgh Castle in Edinburgh, and Holyrood once", () => {
  const list = [place("Edinburgh Castle", "see", 55.9486, -3.1999, 90), place("Abbey and Palace of Holyroodhouse", "see", 55.9527, -3.172, 80), place("Holyrood Palace", "see", 55.9526, -3.1723, 70)];
  const names = planCity(withoutTwins(list), { lat: 55.95, lon: -3.19 }, { days: 1, city: 0, cityName: "Edinburgh", interests: [], pace: "Steady", cost: () => null })[0].stops.map((s) => s.name);
  expect(names.sort()).toEqual(["Abbey and Palace of Holyroodhouse", "Edinburgh Castle"]);
});

it("knows one place under two names by its photo", () => {
  const [a, b, far] = [place("Rialto", "see", 45, 12), place("Ponte di Rialto", "see", 45.001, 12), place("Copy", "see", 46, 12)].map((p) => ({ ...p, image: "Rialto.jpg" }));
  expect(withoutTwins([a, b, far]).map((p) => p.name)).toEqual(["Rialto", "Copy"]);
});
