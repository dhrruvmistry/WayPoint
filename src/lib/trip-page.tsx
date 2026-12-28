import "server-only";
import { TripView } from "@/components/trip/TripView";
import type { Trip } from "@/db/schema";
import { aiReady } from "./ai";
import { getRates } from "./rates";
import { addDays } from "./trip";
import { getWeather } from "./weather";

/** The trip page, for its owner or for anyone with the shared link. */
export async function TripPage({ trip, readOnly }: { trip: Trip; readOnly: boolean }) {
  const starts = trip.cities.map((_, i) => trip.cities.slice(0, i).reduce((n, c) => n + c.days, 0));
  const [rates, ...weather] = await Promise.all([getRates(), ...trip.cities.map((c, i) => getWeather(c.city, addDays(trip.startDate, starts[i]), c.days).catch(() => []))]);
  const { userId, createdAt, updatedAt, ...data } = trip;
  void userId; void createdAt; void updatedAt;
  return <TripView key={trip.startDate} trip={readOnly ? { ...data, budget: 0, plan: { ...data.plan, days: data.plan.days.map((d) => ({ ...d, stops: d.stops.map((s) => ({ ...s, note: undefined })) })) } } : data} weather={weather.flat()} rates={rates} aiOn={aiReady()} readOnly={readOnly} />;
}
