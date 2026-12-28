import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TripPage } from "@/lib/trip-page";
import { placeNames } from "@/lib/trip";
import { getShared } from "@/lib/trips";

type Props = { params: Promise<{ share: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const trip = await getShared((await params).share);
  return { title: trip ? `${trip.plan.days.length} days in ${placeNames(trip.cities)}` : "Trip", robots: { index: false } };
}
export default async function Page({ params }: Props) {
  const trip = await getShared((await params).share);
  if (!trip) notFound();
  return <TripPage trip={trip} readOnly />;
}
