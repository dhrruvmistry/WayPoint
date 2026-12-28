import "server-only";
import { and, between, desc, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { places } from "@/db/schema";
import { destination, type Cover } from "./destinations";
import { distanceKm } from "./geo";
import type { City } from "./city";
import type { Plan } from "./trip";

/** How the home page asks about a city. */
export const cityQuery = z.object({ name: z.string().min(1).max(90), country: z.string().max(90), lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180) });

/** Lead pictures that are not a view of the place. */
const NOT_A_VIEW = /montage|collage|mosaic|flag|coat|logo|seal|map|locat|banner|\.(svg|png|gif|tiff?)$/i;
const credit = (title: string): Pick<Cover, "credit" | "href"> => ({ credit: "Wikimedia Commons", href: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replaceAll(" ", "_"))}` });
const small = (url: string) => url.replace("/1920px-", "/960px-");

export async function wiki(host: string, query: Record<string, string>) {
  const url = `https://${host}/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...query })}`;
  const r = await fetch(url, { headers: { "User-Agent": "trip-planner/1.0" }, next: { revalidate: 2_592_000 }, signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`wiki ${r.status}`);
  return ((await r.json()).query?.pages ?? []) as Record<string, never>[];
}

/** A wide photo for any city: ours, then Wikipedia's, then its best known sight. */
export async function coverOf(city: Pick<City, "name" | "country" | "lat" | "lon">): Promise<Cover | null> {
  const ours = destination(city.name, city.country);
  if (ours) { const { src, small, credit, href } = ours; return { src, small, credit, href }; }
  type Lead = { pageimage?: string; thumbnail?: { source: string; width: number; height: number }; coordinates?: { lat: number; lon: number }[] };
  try {
    const [page] = await wiki("en.wikipedia.org", { prop: "pageimages|coordinates", piprop: "name|thumbnail", pithumbsize: "1920", redirects: "1", titles: city.name }) as unknown as Lead[];
    const here = page?.coordinates?.[0], t = page?.thumbnail;
    if (page?.pageimage && t && here && distanceKm(here, city) < 80 && t.width > t.height * 1.15 && t.width >= 1200 && !NOT_A_VIEW.test(page.pageimage)) return { src: t.source, small: small(t.source), ...credit(page.pageimage) };
  } catch { /* try a sight instead */ }
  try {
    const sights = await db.select({ image: places.image }).from(places)
      .where(and(eq(places.kind, "see"), isNotNull(places.image), between(places.lat, city.lat - 0.15, city.lat + 0.15), between(places.lon, city.lon - 0.2, city.lon + 0.2)))
      .orderBy(desc(places.fame)).limit(12);
    const names = sights.map((s) => s.image!).filter((n) => !NOT_A_VIEW.test(n));
    if (!names.length) return null;
    type File = { title: string; imageinfo?: { thumburl: string; width: number; height: number }[] };
    const files = await wiki("commons.wikimedia.org", { prop: "imageinfo", iiprop: "url|size", iiurlwidth: "1920", titles: names.map((n) => `File:${n}`).join("|") }) as unknown as File[];
    for (const n of names) {
      const f = files.find((x) => x.title.slice(5) === n.replaceAll("_", " ")), i = f?.imageinfo?.[0];
      if (i && i.width >= 1400 && i.width > i.height * 1.2 && i.width < i.height * 2.6) return { src: i.thumburl, small: small(i.thumburl), ...credit(n) };
    }
  } catch { /* the page works without a photo */ }
  return null;
}

type Named = { name: string; lat: number; lon: number };
/** Wikipedia's main photo of each place, by name. A page counts only if it is about that very spot. */
export async function leadPhotos(list: Named[]): Promise<Map<string, string>> {
  const spots = new Map(list.filter((s) => s.name.length < 90 && !/[|#<>[\]{}]/.test(s.name)).slice(0, 100).map((s) => [s.name, s])), all = [...spots.keys()];
  type Page = { title: string; pageimage?: string; coordinates?: { lat: number; lon: number }[] };
  type Reply = { pages?: Page[]; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] };
  const photos = new Map<string, string>();
  await Promise.all([all.slice(0, 50), all.slice(50)].filter((l) => l.length).map(async (names) => {
    const url = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "pageimages|coordinates", piprop: "name", pilimit: "50", colimit: "50", redirects: "1", titles: names.join("|") })}`;
    const r = await fetch(url, { headers: { "User-Agent": "trip-planner/1.0" }, next: { revalidate: 2_592_000 }, signal: AbortSignal.timeout(3500) });
    const { pages: found = [], normalized = [], redirects = [] } = ((await r.json()).query ?? {}) as Reply;
    for (const name of names) {
      const tidy = normalized.find((n) => n.from === name)?.to ?? name, title = redirects.find((n) => n.from === tidy)?.to ?? tidy;
      const page = found.find((f) => f.title === title), at = page?.coordinates?.[0];
      if (page?.pageimage && at && distanceKm(at, spots.get(name)!) < 1.5 && !NOT_A_VIEW.test(page.pageimage)) photos.set(name, page.pageimage.replaceAll("_", " "));
    }
  })).catch(() => {});
  return photos;
}

/** Adds Wikipedia's photo to sights the guide has no picture for. */
export async function withPhotos(plan: Plan): Promise<Plan> {
  const photos = await leadPhotos(plan.days.flatMap((d) => d.stops).filter((s) => !s.image));
  if (!photos.size) return plan;
  return { ...plan, days: plan.days.map((d) => ({ ...d, stops: d.stops.map((s) => (s.image || !photos.has(s.name) ? s : { ...s, image: photos.get(s.name) })) })) };
}
