import "server-only";
import type { Rates } from "./money";

/** Today's rates, refreshed twice a day. Without them the app still works and leaves conversions out. */
export async function getRates(): Promise<Rates> {
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: 43_200 }, signal: AbortSignal.timeout(5000) });
    return (await r.json()).rates ?? {};
  } catch {
    return {};
  }
}
