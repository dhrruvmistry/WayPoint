import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Place } from "@/lib/planner";
import type { TripRequest } from "@/lib/trip";

vi.mock("server-only", () => ({}));
process.env.GEMINI_API_KEY = "test";
const { changePlan, writeCity } = await import("@/lib/ai");

const places: Place[] = Array.from({ length: 24 }, (_, i) => ({
  id: `p${i}`, name: `Place ${i}`, kind: i % 3 === 2 ? "eat" : "see", lat: 40 + i * 0.001, lon: 10, about: "About it.", fame: 50 - i, page: "Test", price: null, hours: null, address: null, url: null, image: null,
}));
const city = { name: "Test", country: "X", iso: "FR", tz: "Europe/Paris", code: "TST", lat: 40, lon: 10 };
const req: TripRequest = { origin: city, cities: [{ city, days: 2 }], startDate: "2027-01-01", people: 2, currency: "EUR", budget: 0, interests: [], pace: "Steady" };
let prompt = "";
const reply = (answer: unknown, status = 200) =>
  vi.stubGlobal("fetch", vi.fn(async (_: string, init: RequestInit) => {
    prompt = JSON.parse(String(init.body)).contents[0].parts[0].text;
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof answer === "string" ? answer : JSON.stringify(answer) }] } }] }), { status });
  }));
const stop = (n: number, more = {}) => ({ n, why: "Go early — it fills up.", minutes: 60, cost: 5, ...more });
beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("writeCity", () => {
  it("drops places that aren't on the list, repeats and silly numbers", async () => {
    reply({ summary: "Nice.", days: [{ title: "One", stops: [stop(0), stop(999), stop(0), stop(1, { minutes: -5, cost: "free" })] }, { title: "Two", stops: [stop(1), stop(2)] }] });
    const r = await writeCity(req, 0, places, () => null, true);
    expect(r.byAi).toBe(true);
    expect(r.days.map((d) => d.stops.length)).toEqual([2, 1]);
    expect(r.days[0].stops[0]).toMatchObject({ cost: 5, minutes: 60, why: "Go early, it fills up." });
    expect(r.days[0].stops[1].cost).toBeNull();
    expect(r.days[0].stops[1].minutes).toBeGreaterThan(0);
  });
  it("fills in a day the model leaves out, without repeating a place", async () => {
    reply({ summary: "", days: [{ title: "One", stops: [stop(0), stop(1)] }] });
    const r = await writeCity(req, 0, places, () => null, true);
    const ids = r.days.flatMap((d) => d.stops.map((s) => s.id));
    expect(r.days).toHaveLength(2);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it.each([["an error", "", 500], ["nonsense", "not json", 200], ["the wrong shape", { days: "x" }, 200]])("still plans the trip when the model sends %s", async (_, answer, status) => {
    reply(answer, status as number);
    const r = await writeCity(req, 0, places, () => null, true);
    expect(r.byAi).toBe(false);
    expect(r.days).toHaveLength(2);
    expect(r.days[0].stops.length).toBeGreaterThan(3);
  });
});

describe("changePlan", () => {
  it("changes only the day it was asked to, and keeps notes on stops that stay", async () => {
    reply("", 500);
    const { days } = await writeCity(req, 0, places, () => null, true);
    days[0].stops[0].note = "Booked";
    const kept = days[0].stops[0].name;
    reply({ reply: "Done.", changes: [] });
    await changePlan("hi", { ...req, plan: { summary: "", days, packed: [], sources: [] } }, [places]);
    const n = Number(new RegExp(`(\\d+)\\. ${kept} \\[`).exec(prompt)![1]);
    reply({ reply: "Easier now.", changes: [{ day: 1, title: "Slow", stops: [stop(n)] }, { day: 9, title: "x", stops: [] }] });
    const r = await changePlan("make day 1 easier", { ...req, plan: { summary: "", days, packed: [], sources: [] } }, [places]);
    expect(r.plan.days[0]).toMatchObject({ title: "Slow", stops: [{ name: kept, note: "Booked" }] });
    expect(r.plan.days[1]).toEqual(days[1]);
  });
  it("says so when the model can't be reached", async () => {
    reply("", 500);
    await expect(changePlan("x", { ...req, plan: { summary: "", days: [], packed: [], sources: [] } }, [places])).rejects.toThrow("Try again in a minute");
  });
});
