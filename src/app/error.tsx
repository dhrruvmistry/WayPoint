"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="px-4 pt-[3vh] sm:px-8">
      <h1 className="display text-[clamp(2.9rem,8.2vw,6.4rem)]">Turbulence</h1>
      <p className="mt-5 max-w-prose text-xl font-medium">This page didn&apos;t load. Your trips are safe.</p>
      <button className="btn mt-6 min-h-14 px-7 text-lg" onClick={reset}>Try again</button>
    </main>
  );
}
