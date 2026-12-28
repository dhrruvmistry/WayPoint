import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { trips } from "@/db/schema";
import { aiReady, AppError, changePlan } from "@/lib/ai";
import { getPlaces } from "@/lib/guide";
import { mayUseAi } from "@/lib/limits";
import { forUser } from "@/lib/route";
import { planSchema } from "@/lib/trip";
import { getTrip } from "@/lib/trips";

export const maxDuration = 120;

export const POST = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  forUser(async (user) => {
    const parsed = z.object({ message: z.string().trim().min(1).max(500) }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AppError("Write a message of up to 500 characters.", 400);
    if (!aiReady()) throw new AppError("The assistant isn't switched on for this site.");
    const trip = await getTrip((await params).id, user.id);
    if (!trip) throw new AppError("That trip doesn't exist any more.", 404);
    if (!(await mayUseAi(user))) throw new AppError("You've used today's AI requests. They reset at midnight UTC. You can still edit the plan by hand.", 429);
    const places = await Promise.all(trip.cities.map((c) => getPlaces(c.city)));
    const { reply, plan } = await changePlan(parsed.data.message, trip, places);
    await db.update(trips).set({ plan: planSchema.parse(plan), updatedAt: new Date() }).where(and(eq(trips.id, trip.id), eq(trips.userId, user.id)));
    return Response.json({ reply, plan });
  });
