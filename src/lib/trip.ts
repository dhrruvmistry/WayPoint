import { z } from "zod";

export const INTERESTS = ["Culture", "Museums", "Nature", "Food", "Nightlife", "Shopping"] as const;
export const PACES = ["Easy", "Steady", "Packed"] as const;
export const MAX_DAYS = 15;
export const MAX_CITIES = 4;
export const KINDS = ["see", "do", "eat", "drink", "buy"] as const;
export type Interest = (typeof INTERESTS)[number];
export type Pace = (typeof PACES)[number];
export type Kind = (typeof KINDS)[number];
export const KIND_NAMES: Record<Kind, string> = { see: "Sight", do: "Activity", eat: "Food", drink: "Drinks", buy: "Shopping" };

const webUrl = z.string().max(600).regex(/^https?:\/\//);
export const citySchema = z.object({
  name: z.string().trim().min(1).max(90), country: z.string().max(90), iso: z.string().max(2), tz: z.string().max(60), code: z.string().max(4),
  lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
});
const stopSchema = z.object({
  id: z.string().max(80),
  name: z.string().trim().min(1).max(160),
  kind: z.enum(KINDS),
  lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
  start: z.string().regex(/^\d\d:\d\d$/),
  minutes: z.number().int().min(5).max(900),
  cost: z.number().min(0).max(1e9).nullable(), // for one person, in the trip's currency
  why: z.string().max(700),
  price: z.string().max(200).optional(), hours: z.string().max(300).optional(), address: z.string().max(200).optional(),
  url: webUrl.optional(), image: z.string().max(300).optional(), note: z.string().max(500).optional(), done: z.boolean().optional(),
});
const daySchema = z.object({ title: z.string().max(120), city: z.number().int().min(0).max(MAX_CITIES - 1), stops: z.array(stopSchema).max(16) });
export const planSchema = z.object({
  summary: z.string().max(900),
  days: z.array(daySchema).min(1).max(MAX_DAYS),
  packed: z.array(z.string().max(80)).max(80),
  sources: z.array(z.object({ title: z.string().max(160), url: webUrl })).max(12),
});
export const requestSchema = z.object({
  origin: citySchema,
  cities: z.array(z.object({ city: citySchema, days: z.number().int().min(1).max(MAX_DAYS) })).min(1).max(MAX_CITIES)
    .refine((c) => c.reduce((n, x) => n + x.days, 0) <= MAX_DAYS, `A trip can be up to ${MAX_DAYS} days.`),
  startDate: z.iso.date(),
  people: z.number().int().min(1).max(20),
  currency: z.string().regex(/^[A-Z]{3}$/),
  budget: z.number().min(0).max(1e10),
  interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length),
  pace: z.enum(PACES),
});
export type Stop = z.infer<typeof stopSchema>;
export type Day = z.infer<typeof daySchema>;
export type Plan = z.infer<typeof planSchema>;
export type TripRequest = z.infer<typeof requestSchema>;
export type Leg = TripRequest["cities"][number];

export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const tripDays = (cities: Leg[]) => cities.reduce((n, c) => n + c.days, 0);
export const daysUntil = (date: string, today = new Date().toISOString().slice(0, 10)) => Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
export const dateText = (date: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
export const placeNames = (cities: Leg[]) => cities.map((c) => c.city.name).join(", ").replace(/, ([^,]*)$/, " and $1");
export function status(startDate: string, days: number, today?: string) {
  const left = daysUntil(startDate, today);
  if (left > 1) return `In ${left} days`;
  if (left === 1) return "Tomorrow";
  if (left > -days) return "Now boarding";
  return "Landed";
}
