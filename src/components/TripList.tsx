import Link from "next/link";
import { ViewTransition } from "react";

export type TripRow = { id: string; name: string; date: string; when: string; image: string | null };

/** Every trip as its photo. The photo grows into the trip's own page when it's opened. */
export const TripList = ({ rows }: { rows: TripRow[] }) => (
  <ul className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-6">
    {rows.map((t, i) => (
      <li key={t.id} className={rows.length === 1 ? "sm:col-span-2 lg:col-span-6" : i % 5 === 0 ? "sm:col-span-2 lg:col-span-4" : "lg:col-span-2"}>
        <Link href={`/trips/${t.id}`} className="group block">
          <ViewTransition name={`trip-${t.id}`} share="cover" default="none">
            <div className="unveil h-[52vh] max-h-[30rem] rounded-[14px] bg-mist" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {t.image && <img src={t.image} alt="" className="h-full w-full object-cover transition-transform duration-[1400ms] ease-arrive group-hover:scale-[1.07]" />}
            </div>
          </ViewTransition>
          <span className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6">
            <span className="title min-w-0 break-words text-[1.7rem] !leading-tight">{t.name}</span>
            <span><span className="font-semibold">{t.when}</span> <span className="soft ml-2">{t.date}</span></span>
          </span>
        </Link>
      </li>
    ))}
  </ul>
);
