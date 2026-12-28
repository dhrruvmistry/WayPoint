import Link from "next/link";

export default function NotFound() {
  return (
    <main className="px-4 pt-[3vh] sm:px-8">
      <h1 className="display text-[clamp(2.9rem,8.2vw,6.4rem)]">Off the map</h1>
      <p className="mt-5 max-w-prose text-xl font-medium">There&apos;s nothing at this address. The trip may have been deleted, or its link turned off.</p>
      <Link className="btn mt-6 min-h-14 px-7 text-lg" href="/">Back to the globe</Link>
    </main>
  );
}
