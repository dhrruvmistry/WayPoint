"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="px-4 pt-[7vh] sm:px-8">
      <h1 className="display text-[clamp(2.8rem,7vw,5.5rem)]"><span className="lift"><span>Something broke</span></span></h1>
      <p className="mt-5 max-w-prose text-lg">This page didn&apos;t load. Your trips are safe.</p>
      <button className="btn mt-6" onClick={reset}>Try again</button>
    </main>
  );
}
