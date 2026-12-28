"use client";
import { PhotoPage } from "@/components/PhotoPage";
import { DESTINATIONS } from "@/lib/destinations";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <PhotoPage photo={DESTINATIONS[1]} title="Something broke">
      <p>This page didn&apos;t load. Your trips are safe.</p>
      <button className="btn mt-6" onClick={reset}>Try again</button>
    </PhotoPage>
  );
}
