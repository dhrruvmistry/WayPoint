import { AppError } from "@/lib/ai";
import { distanceKm } from "@/lib/geo";
import { getPlaces } from "@/lib/guide";
import { convert, readPrice } from "@/lib/money";
import { toStop, worth } from "@/lib/planner";
import { getRates } from "@/lib/rates";
import { forUser } from "@/lib/route";
import { getTrip } from "@/lib/trips";

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Places to add or swap in: the best ones near a point that aren't on the trip yet. */
export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  forUser(async (user) => {
    const trip = await getTrip((await params).id, user.id);
    if (!trip) throw new AppError("That trip doesn't exist any more.", 404);
    const q = new URL(request.url).searchParams;
    const leg = trip.cities[Number(q.get("city"))] ?? trip.cities[0];
    const lat = Number(q.get("lat")), lon = Number(q.get("lon"));
    const at = q.has("lat") && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : leg.city;
    const text = fold((q.get("q") ?? "").slice(0, 60));
    const kind = q.get("kind");
    const [places, rates] = await Promise.all([getPlaces(leg.city, 40, 900), getRates()]);
    const used = new Set(trip.plan.days.flatMap((d) => d.stops.map((s) => s.id)));
    const found = places
      .filter((p) => !used.has(p.id) && (!kind || p.kind === kind) && (!text || fold(p.name).includes(text)))
      .map((p) => ({ p, km: distanceKm(p, at) }))
      .sort((a, b) => a.km - worth(a.p, trip.interests) * 0.35 - (b.km - worth(b.p, trip.interests) * 0.35))
      .slice(0, 12)
      .map(({ p, km }) => {
        const price = readPrice(p.price ?? undefined, leg.city.iso);
        const cost = price && convert(price.amount, price.currency, trip.currency, rates);
        return { ...toStop(p, cost === null ? null : Math.round(cost * 100) / 100), km: Math.round(km * 10) / 10 };
      });
    return Response.json({ places: found });
  });
