import { after } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/ai";
import { clearOldGuests } from "@/lib/auth";
import { forUser } from "@/lib/route";
import { createTrip } from "@/lib/trips";
import { requestSchema } from "@/lib/trip";

export const maxDuration = 120;
const body = z.object({ trip: requestSchema });

export const POST = (request: Request) =>
  forUser(async (user) => {
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? "Check the trip and try again.", 400);
    after(() => clearOldGuests().catch(console.error));
    return Response.json({ id: await createTrip(user, parsed.data.trip) });
  });
