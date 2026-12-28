import "server-only";
import type { Point } from "./geo";
import { addDays, daysUntil } from "./trip";

export type Weather = { date: string; high: number; low: number; rain: number; sky: "clear" | "cloud" | "rain" | "snow" | "storm"; forecast: boolean };
type Daily = { time: string[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[]; weather_code: (number | null)[]; precipitation_probability_max?: (number | null)[]; precipitation_sum?: (number | null)[] };

export const skyOf = (code: number): Weather["sky"] =>
  code >= 95 ? "storm" : (code >= 71 && code <= 77) || code === 85 || code === 86 ? "snow" : code >= 51 ? "rain" : code >= 3 ? "cloud" : "clear";

const read = async (url: string, revalidate: number): Promise<Daily | null> => {
  const r = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(7000) }).catch(() => null);
  return r?.ok ? ((await r.json()).daily ?? null) : null;
};

/** The forecast for dates close enough to have one; otherwise what those dates were like over the last three years. */
export async function getWeather(at: Point, start: string, days: number): Promise<Weather[]> {
  const where = `latitude=${at.lat}&longitude=${at.lon}&timezone=auto`;
  const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
  const ahead = daysUntil(start);
  const wantForecast = ahead + days > 0 && ahead < 15;
  const forecast = wantForecast ? await read(`https://api.open-meteo.com/v1/forecast?${where}&forecast_days=16&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`, 10_800) : null;
  const known = new Map<string, Weather>();
  forecast?.time.forEach((date, i) => {
    const high = forecast.temperature_2m_max[i], low = forecast.temperature_2m_min[i];
    if (high === null || low === null) return;
    known.set(date, { date, high, low, rain: forecast.precipitation_probability_max?.[i] ?? 0, sky: skyOf(forecast.weather_code[i] ?? 0), forecast: true });
  });
  const missing = dates.filter((d) => !known.has(d));
  if (missing.length) {
    const back = Math.max(1, Math.ceil((daysUntil(missing.at(-1)!) + 10) / 365));
    const years = await Promise.all([0, 1, 2].map((k) => {
      const shift = (d: string) => addDays(d, -364 * (back + k));
      return read(`https://archive-api.open-meteo.com/v1/archive?${where}&start_date=${shift(missing[0])}&end_date=${shift(missing.at(-1)!)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum`, 2_592_000);
    }));
    missing.forEach((date) => {
      const i = daysUntil(date, missing[0]);
      const past = years.flatMap((y) => (y && y.temperature_2m_max[i] != null && y.temperature_2m_min[i] != null ? [{ high: y.temperature_2m_max[i]!, low: y.temperature_2m_min[i]!, wet: (y.precipitation_sum?.[i] ?? 0) >= 1, code: y.weather_code[i] ?? 0 }] : []));
      if (!past.length) return;
      const mean = (k: "high" | "low") => past.reduce((n, p) => n + p[k], 0) / past.length;
      const wet = past.filter((p) => p.wet);
      known.set(date, { date, high: mean("high"), low: mean("low"), rain: Math.round((wet.length / past.length) * 100), sky: wet.length * 2 > past.length ? skyOf(wet[0].code) : skyOf(Math.min(...past.map((p) => p.code))), forecast: false });
    });
  }
  return dates.flatMap((d) => known.get(d) ?? []);
}
