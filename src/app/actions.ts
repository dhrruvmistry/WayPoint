"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { trips } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { planSchema, type Plan } from "@/lib/trip";
import { newId } from "@/lib/trips";

const idSchema = z.string().max(40);
async function mine(id: string) {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  return and(eq(trips.id, idSchema.parse(id)), eq(trips.userId, user.id));
}

export async function savePlan(id: string, plan: Plan) {
  const where = await mine(id);
  const saved = await db.update(trips).set({ plan: planSchema.parse(plan), updatedAt: new Date() }).where(where).returning({ id: trips.id });
  if (!saved.length) throw new Error("No such trip");
}

export async function moveTrip(id: string, startDate: string) {
  await db.update(trips).set({ startDate: z.iso.date().parse(startDate), updatedAt: new Date() }).where(await mine(id));
  revalidatePath(`/trips/${id}`);
}

export async function shareTrip(id: string, on: boolean) {
  const shareId = on ? newId(12) : null;
  await db.update(trips).set({ shareId }).where(await mine(id));
  return shareId;
}

export async function deleteTrip(id: string) {
  await db.delete(trips).where(await mine(id));
  revalidatePath("/trips");
}
