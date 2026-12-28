import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { TripPage } from "@/lib/trip-page";
import { placeNames } from "@/lib/trip";
import { getTrip } from "@/lib/trips";

type Props = { params: Promise<{ id: string }> };
const load = async ({ params }: Props) => {
  const user = await getUser();
  return user ? { trip: await getTrip((await params).id, user.id) } : null;
};
export async function generateMetadata(p: Props): Promise<Metadata> {
  const trip = (await load(p))?.trip;
  return { title: trip ? placeNames(trip.cities) : "Trip" };
}
export default async function Page(p: Props) {
  const found = await load(p);
  if (!found) redirect("/sign-in");
  if (!found.trip) notFound();
  return <TripPage trip={found.trip} readOnly={false} />;
}
