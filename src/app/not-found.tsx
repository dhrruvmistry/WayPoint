import Link from "next/link";

export default function NotFound() {
  return (
    <main className="px-4 pt-[7vh] sm:px-8">
      <h1 className="display text-[clamp(2.8rem,7vw,5.5rem)]"><span className="lift"><span>Page not found</span></span></h1>
      <p className="mt-5 max-w-prose text-lg">There&apos;s nothing at this address. The trip may have been deleted, or its link turned off.</p>
      <Link className="btn mt-6" href="/">Go to the start</Link>
    </main>
  );
}
