import "server-only";
import ready from "@/data/days.json";
import type { City } from "./city";
import { leadPhotos, wiki } from "./cover";
import { destination } from "./destinations";
import { getPlaces } from "./guide";
import { firstLines, planCity, worth } from "./planner";
import type { Interest } from "./trip";

export type Scene = { id: string; name: string; start: string; lat: number; lon: number; why: string; src: string; small: string; credit: string; href: string; then: { name: string; start: string } | null };

type File = { title: string; imageinfo?: { thumburl: string; descriptionurl: string; width: number; height: number; extmetadata?: Record<string, { value: string } | undefined> }[] };
const words = (html = "") => html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&quot;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
/** Ends a shortened text at its last full clause. */
const whole = (t: string) => { const end = Math.max(t.lastIndexOf(", "), t.lastIndexOf(". ")); return t.endsWith("…") && end > 45 ? `${t.slice(0, end)}.` : t; };
const INTERESTS: Interest[] = ["Culture", "Food"];

/** The planner's day here, made only of sights that have a good wide photo. Null when there are too few. */
export async function makeDay(city: Pick<City, "name" | "lat" | "lon">, skip: string[] = []): Promise<Scene[] | null> {
  const places = await getPlaces(city);
  const sights = places.filter((p) => p.kind === "see" && p.about.length > 40 && p.name.length < 60 && !/[|#<>[\]{}]/.test(p.name) && !skip.includes(p.name)).sort((a, b) => worth(b, INTERESTS) - worth(a, INTERESTS)).slice(0, 25);
  if (sights.length < 3) return null;
  // Wikipedia's main photo of a sight is usually better than the guide's, so both are looked at.
  const lead = await leadPhotos(sights);
  const names = [...new Set(sights.flatMap((p) => [lead.get(p.name), p.image]).filter((n) => n && /\.jpe?g$/i.test(n)))].slice(0, 50) as string[];
  if (names.length < 3) return null;
  const files = await wiki("commons.wikimedia.org", { prop: "imageinfo", iiprop: "url|size|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName", iiurlwidth: "1920", titles: names.map((n) => `File:${n}`).join("|") }) as unknown as File[];
  const usable = (name?: string | null) => {
    const i = files.find((f) => f.title.slice(5) === name?.replaceAll("_", " "))?.imageinfo?.[0];
    return i && i.width >= 1600 && i.width > i.height * 1.2 && i.width < i.height * 2.4 ? i : null;
  };
  const byId = new Map(sights.map((p) => [p.id, usable(lead.get(p.name)) ?? usable(p.image)]));
  const seen = new Set<string>();
  const wide = sights.filter((p) => { const i = byId.get(p.id); return i && !seen.has(i.thumburl) && seen.add(i.thumburl); });
  const [{ stops }] = planCity([...wide, ...places.filter((p) => p.kind === "eat")], city, { days: 1, city: 0, cityName: city.name, interests: INTERESTS, pace: "Packed", cost: () => null });
  const scenes = stops.flatMap((s, k): Scene[] => {
    const i = byId.get(s.id);
    if (!i) return [];
    const next = stops[k + 1], by = words(i.extmetadata?.Artist?.value);
    return [{
      id: s.id, name: s.name, start: s.start, lat: s.lat, lon: s.lon, why: whole(firstLines(s.why, 150)),
      src: i.thumburl, small: i.thumburl.replace("/1920px-", "/960px-"), credit: [by && by.length < 60 ? by : "Wikimedia Commons", i.extmetadata?.LicenseShortName?.value].filter(Boolean).join(", "), href: i.descriptionurl,
      then: next && !byId.get(next.id) ? { name: next.name, start: next.start } : null,
    }];
  });
  return scenes.length >= 3 ? scenes.slice(0, 5) : null;
}

/** The home page's own cities are planned ahead of time by scripts/days.ts. */
export const sampleDay = (city: Pick<City, "name" | "country" | "lat" | "lon">): Promise<Scene[] | null> =>
  Promise.resolve(destination(city.name, city.country) ? (ready as Record<string, Scene[]>)[city.name] ?? null : makeDay(city));
