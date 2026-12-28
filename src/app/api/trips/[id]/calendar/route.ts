import { AppError } from "@/lib/ai";
import { toCalendar } from "@/lib/ics";
import { forUser } from "@/lib/route";
import { getTrip } from "@/lib/trips";

export const GET = (_: Request, { params }: { params: Promise<{ id: string }> }) =>
  forUser(async (user) => {
    const trip = await getTrip((await params).id, user.id);
    if (!trip) throw new AppError("That trip doesn't exist any more.", 404);
    return new Response(toCalendar(trip), { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'attachment; filename="trip.ics"' } });
  });
