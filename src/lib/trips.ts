import "server-only";
import { randomBytes } from "node:crypto";
import { and, count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { trips } from "@/db/schema";
import { aiReady, AppError, writeCity } from "./ai";
import { getPlaces, sourcesOf } from "./guide";
import { mayUseAi, within } from "./limits";
import { convert, readPrice } from "./money";
import type { Place } from "./planner";
import { getRates } from "./rates";
import { placeNames, planSchema, tripDays, type Plan, type TripRequest } from "./trip";

export const newId = (bytes = 9) => randomBytes(bytes).toString("base64url");

export async function createTrip(user: { id: string; isAnonymous?: boolean | null }, req: TripRequest, livery: string) {
  const [[{ n }], rates, allowed, ...places] = await Promise.all([
    db.select({ n: count() }).from(trips).where(eq(trips.userId, user.id)),
    getRates(),
    within(`plan:${user.id}`, 40),
    ...req.cities.map((c) => getPlaces(c.city)),
  ]);
  if (!allowed) throw new AppError("That's 40 trips planned today. You can plan more tomorrow.", 429);
  if (n >= 100) throw new AppError("You have 100 trips saved. Delete one to plan another.", 409);
  const useAi = aiReady() && (await mayUseAi(user));

  const cities = await Promise.all(req.cities.map(({ city }, i) => {
    const cost = (p: Place) => {
      const price = readPrice(p.price ?? undefined, city.iso);
      const amount = price && convert(price.amount, price.currency, req.currency, rates);
      return amount === null || amount === undefined ? null : Math.round(amount * 100) / 100;
    };
    return writeCity(req, i, places[i], cost, useAi);
  }));

  const days = cities.flatMap((c) => c.days);
  const used = new Set(days.flatMap((d) => d.stops.map((s) => s.id)));
  const stops = used.size;
  const plan: Plan = planSchema.parse({
    summary: cities.map((c) => c.summary).filter(Boolean).join(" ") ||
      (stops ? `${tripDays(req.cities)} days in ${placeNames(req.cities)} with ${stops} stops, grouped so that each day stays in one part of town.` : `Our guide has no places listed near ${placeNames(req.cities)} yet, so the days are open for you to fill.`),
    days, packed: [], sources: sourcesOf(places.flat().filter((p) => used.has(p.id))),
  });
  const id = newId();
  await db.insert(trips).values({ id, userId: user.id, ...req, budget: Math.round(req.budget), livery, plan, writtenByAi: cities.some((c) => c.byAi) });
  return id;
}

export const listTrips = (userId: string) => db.select().from(trips).where(eq(trips.userId, userId)).orderBy(desc(trips.createdAt));

export async function getTrip(id: string, userId: string) {
  const [trip] = await db.select().from(trips).where(and(eq(trips.id, id), eq(trips.userId, userId)));
  return trip ?? null;
}
export async function getShared(shareId: string) {
  const [trip] = await db.select().from(trips).where(eq(trips.shareId, shareId));
  return trip ?? null;
}
