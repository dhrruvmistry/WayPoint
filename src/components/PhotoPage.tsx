import type { Destination } from "@/lib/destinations";

/** A page that is one photo with a few words on it. */
export const PhotoPage = ({ photo, title, children }: { photo: Destination; title: string; children: React.ReactNode }) => (
  <main className="on-photo relative isolate flex min-h-svh flex-col justify-end overflow-hidden bg-[#25292b]">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={photo.src} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover" />
    <div className="scrim absolute inset-0 -z-10" />
    <div className="gutter pb-10">
      <h1 className="display text-[clamp(3.2rem,10vw,10rem)]">{title}</h1>
      <div className="mt-6 max-w-prose text-lg">{children}</div>
    </div>
  </main>
);
